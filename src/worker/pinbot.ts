import "dotenv/config";

import { hostname } from "node:os";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { executerTache } from "@/lib/pinbot/agent";
import { declencherRoutinesEchues } from "@/lib/pinbot/routines";
import { mettreEnVeille } from "@/lib/pinbot/ordinateur";
import { balayerDroitsPinBot } from "@/lib/pinbot/suppression";
import { BAIL_MS, RENOUVELLEMENT_MS } from "@/lib/pinbot/taches-rules";
import { journal } from "@/lib/journal";

/**
 * Le worker de PinBot : ce qui fait tourner le bot onglet fermé.
 *
 *   node --conditions=react-server --import tsx --import ./src/worker/crochets.mjs src/worker/pinbot.ts
 *
 * Il réclame les tâches en file par une seule requête (`FOR UPDATE SKIP
 * LOCKED`), en tient le bail tant qu'il y travaille, et déclenche les
 * routines échues. Un second worker peut tourner à côté sans rien doubler ;
 * un worker qui meurt laisse expirer ses baux, et un autre reprend.
 */

const OUVRIER = `${hostname()}-${process.pid}-${randomBytes(3).toString("hex")}`;
const SIMULTANEES = Math.max(1, Number(process.env.PINBOT_TACHES_SIMULTANEES ?? 4));

const enCours = new Map<string, { fence: number; arret: AbortController }>();
let fermeture = false;

/** Réclame la plus ancienne tâche disponible, une par bot à la fois. */
async function reclamer(): Promise<{ id: string; bailFence: number } | null> {
  const lignes = await prisma.$queryRaw<{ id: string; bailFence: number }[]>`
    UPDATE pinbot_taches AS t
    SET statut = 'en_cours',
        "bailDe" = ${OUVRIER},
        "bailJusqua" = now() + (${BAIL_MS} * interval '1 millisecond'),
        "bailFence" = t."bailFence" + 1,
        debut = coalesce(t.debut, now())
    WHERE t.id = (
      SELECT c.id FROM pinbot_taches AS c
      WHERE (c.statut = 'en_file' OR (c.statut = 'en_cours' AND c."bailJusqua" < now()))
        AND NOT EXISTS (
          SELECT 1 FROM pinbot_taches AS o
          WHERE o."pinbotId" = c."pinbotId" AND o.id <> c.id
            AND o.statut = 'en_cours' AND o."bailJusqua" >= now()
        )
      ORDER BY c."createdAt"
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING t.id, t."bailFence"`;
  return lignes[0] ?? null;
}

async function renouveler(id: string, fence: number) {
  const r = await prisma.pinBotTache.updateMany({
    where: { id, bailFence: fence, statut: "en_cours" },
    data: { bailJusqua: new Date(Date.now() + BAIL_MS) },
  });
  return r.count === 1;
}

function lancer(id: string, fence: number) {
  const arret = new AbortController();
  enCours.set(id, { fence, arret });
  const battement = setInterval(() => {
    renouveler(id, fence)
      .then((ok) => {
        if (!ok) arret.abort();
      })
      .catch((e) => journal.erreur("PinBot : bail non renouvelé", e));
  }, RENOUVELLEMENT_MS);

  executerTache(id, fence, arret.signal)
    .catch((e) => journal.erreur("PinBot : tâche interrompue", e))
    .finally(() => {
      clearInterval(battement);
      enCours.delete(id);
    });
}

/** Une tâche arrêtée par l'utilisateur coupe l'appel au modèle en cours. */
async function surveillerArrets() {
  if (enCours.size === 0) return;
  const lignes = await prisma.pinBotTache.findMany({
    where: { id: { in: [...enCours.keys()] } },
    select: { id: true, statut: true, bailFence: true },
  });
  for (const l of lignes) {
    const suivie = enCours.get(l.id);
    if (suivie && (l.statut !== "en_cours" || l.bailFence !== suivie.fence)) suivie.arret.abort();
  }
}

async function boucle() {
  let tic = 0;
  while (!fermeture) {
    try {
      while (enCours.size < SIMULTANEES) {
        const t = await reclamer();
        if (!t) break;
        lancer(t.id, t.bailFence);
      }
      if (tic % 5 === 0) await surveillerArrets();
      if (tic % 20 === 0) await declencherRoutinesEchues();
      if (tic % 60 === 30) await mettreEnVeille();
      // Toutes les dix minutes : les pertes d'accès hors fin d'abonnement.
      if (tic % 600 === 300) await balayerDroitsPinBot();
    } catch (e) {
      journal.erreur("PinBot : boucle du worker", e);
    }
    tic += 1;
    await new Promise((r) => setTimeout(r, 1_000));
  }
}

async function arreter() {
  if (fermeture) return;
  fermeture = true;
  journal.info(`PinBot : arrêt du worker ${OUVRIER}`);
  for (const { arret } of enCours.values()) arret.abort();
  // Les tâches interrompues retournent en file : le prochain worker les
  // reprend depuis leur dernier état, sans attendre l'expiration du bail.
  await prisma.pinBotTache
    .updateMany({ where: { bailDe: OUVRIER, statut: "en_cours" }, data: { statut: "en_file", bailDe: null, bailJusqua: null } })
    .catch(() => undefined);
  process.exit(0);
}

process.on("SIGTERM", () => void arreter());
process.on("SIGINT", () => void arreter());

journal.info(`PinBot : worker ${OUVRIER} démarré (${SIMULTANEES} tâches simultanées)`);
void boucle();
