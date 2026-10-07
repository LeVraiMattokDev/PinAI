import "server-only";

import type { OutilDeclare } from "@/lib/llm";
import { prisma } from "@/lib/prisma";
import { aUnOrdinateur, debutDuMois, minutesDuMois, minutesUtilisees, peutAllumer, type DroitsPinBot } from "@/lib/pinbot/acces-rules";
import { resolveUserEntitlement } from "@/lib/entitlement";
import type { ElementDePage } from "@/lib/pinbot/accord-rules";
import type { ContexteOutil, ResultatOutil } from "@/lib/pinbot/outils";
import { superviseur, superviseurConfigure } from "@/lib/pinbot/superviseur";
import { DUREE_JETON_MS, sceller, type ContenuJeton } from "@/lib/pinbot/jeton-ecran-rules";
import { randomBytes } from "node:crypto";
import { ancreDuCycle } from "@/lib/usage";
import { journal } from "@/lib/journal";

/**
 * L'ordinateur de PinBot, vu du worker.
 *
 * Il s'allume à la première action qui en a besoin, et s'éteint après dix
 * minutes sans activité : dix ordinateurs allumés à la fois, c'est la
 * capacité visée sur la machine, pas le nombre d'abonnés. Le dossier et le
 * profil du navigateur, eux, restent sur disque d'une session à l'autre.
 *
 * Les outils et leur découpage (lire la page, agir sur ses éléments nommés,
 * regarder l'écran, terminal, fichiers) suivent ceux de Rakazo (Apache-2.0).
 */
export type ModeOrdinateur = "aucun" | "texte" | "ecran";

const MAX_ALLUMES = Math.max(1, Number(process.env.PINBOT_ORDINATEURS_MAX ?? 10));
const VEILLE_MS = 10 * 60_000;
const SORTIE_TERMINAL = 20_000;

class ErreurOrdinateur extends Error {}

/** Le dernier relevé de page de chaque compte, pour juger un clic. */
const releves = new Map<string, Record<string, ElementDePage>>();

export async function minutesRestantes(userId: string, heuresMois: number) {
  const maintenant = new Date();
  const debut = debutDuMois(await ancreDuCycle(userId), maintenant);
  const sessions = await prisma.sessionOrdinateur.findMany({
    where: { userId, OR: [{ fin: null }, { fin: { gt: debut } }] },
    select: { debut: true, fin: true },
  });
  // Les heures données ou retirées depuis la console ce mois-ci.
  const ajuste = await prisma.ordinateurAjustement.aggregate({
    where: { userId, createdAt: { gte: debut } },
    _sum: { minutes: true },
  });
  return minutesDuMois(heuresMois) + (ajuste._sum.minutes ?? 0) - minutesUtilisees(sessions, debut, maintenant);
}

export async function modeOrdinateur(userId: string, droits: DroitsPinBot, vision: boolean): Promise<ModeOrdinateur> {
  if (!superviseurConfigure() || !aUnOrdinateur(droits)) return "aucun";
  if ((await minutesRestantes(userId, droits!.pinbotHeuresMois)) <= 0) return "aucun";
  return vision ? "ecran" : "texte";
}

/** Allume l'ordinateur s'il ne l'est pas, et note l'activité. */
async function assurerAllume(userId: string) {
  const ordi = await prisma.ordinateur.upsert({ where: { userId }, create: { userId }, update: {} });
  if (ordi.etat === "allume") {
    await prisma.ordinateur.update({ where: { userId }, data: { derniereActivite: new Date() } });
    return;
  }
  const allumes = await prisma.ordinateur.count({ where: { etat: { in: ["allume", "demarrage"] } } });
  // Le forfait n'est relu que lorsque la place réservée est en jeu.
  const payant = peutAllumer(allumes, MAX_ALLUMES, false)
    || ((await resolveUserEntitlement(userId)).plan?.priceMonthlyCents ?? 0) > 0;
  if (!peutAllumer(allumes, MAX_ALLUMES, payant)) {
    throw new ErreurOrdinateur("Tous les ordinateurs sont occupés en ce moment. Réessayez dans quelques minutes, ou continuez sans.");
  }
  // Réservé avant l'appel au superviseur : deux tâches simultanées ne
  // dépassent pas ensemble le plafond.
  const reserve = await prisma.ordinateur.updateMany({ where: { userId, etat: "arrete" }, data: { etat: "demarrage" } });
  if (reserve.count === 0) {
    await new Promise((r) => setTimeout(r, 3_000));
    return assurerAllume(userId);
  }
  try {
    await superviseur.allumer(userId);
  } catch (e) {
    await prisma.ordinateur.update({ where: { userId }, data: { etat: "arrete" } });
    journal.erreur("PinBot : ordinateur non allumé", e);
    throw new ErreurOrdinateur("L'ordinateur n'a pas pu démarrer. Réessayez plus tard.");
  }
  await prisma.$transaction([
    prisma.ordinateur.update({
      where: { userId },
      data: { etat: "allume", derniereActivite: new Date(), generation: { increment: 1 } },
    }),
    prisma.sessionOrdinateur.create({ data: { userId } }),
  ]);
}

/** L'utilisateur tient-il la souris en ce moment ? */
async function controleUtilisateur(userId: string) {
  const ordi = await prisma.ordinateur.findUnique({ where: { userId }, select: { controleJusqua: true } });
  return Boolean(ordi?.controleJusqua && ordi.controleJusqua > new Date());
}

async function executer(userId: string, argv: string[], options: { entree?: string; delaiMs?: number; binaire?: boolean } = {}) {
  await assurerAllume(userId);
  return superviseur.executer(userId, argv, options);
}

/** Une capture de l'écran, en JPEG pour garder le contexte léger. */
async function capture(userId: string): Promise<string> {
  const r = await executer(userId, ["bash", "-c", "import -window root -quality 70 jpeg:-"], { binaire: true, delaiMs: 20_000 });
  if (r.code !== 0 || !r.sortie) throw new ErreurOrdinateur("Capture d'écran impossible.");
  return `data:image/jpeg;base64,${r.sortie}`;
}

/**
 * Relance Chromium s'il ne tourne plus, et attend son port de pilotage.
 *
 * L'image ne le lance qu'au démarrage de l'ordinateur : fermé d'un clic
 * pendant une prise en main, ou tombé, rien ne le rouvrait. Le bot échouait
 * alors sur chaque page, et la prise en main montrait un bureau vide.
 * `$HOME` reste littéral dans la ligne de commande de bash : `pgrep` ne se
 * trouve donc pas lui-même.
 */
const RELANCE_NAVIGATEUR =
  'pgrep -f -- "--user-data-dir=$HOME/.config/pinbot-chromium" >/dev/null || { ' +
  "setsid -f pinbot-navigateur about:blank >>/tmp/pinbot/navigateur.log 2>&1 </dev/null; " +
  "for _ in $(seq 1 60); do curl -sf -m 1 http://127.0.0.1:9222/json/version >/dev/null && break; sleep 0.25; done; }";

async function assurerNavigateur(userId: string) {
  await executer(userId, ["bash", "-c", RELANCE_NAVIGATEUR], { delaiMs: 25_000 });
}

async function pagePilote(userId: string, commande: "navigate" | "snapshot" | "act", args: Record<string, unknown>) {
  await assurerNavigateur(userId);
  const r = await executer(userId, ["pinbot-page", commande], { entree: `${JSON.stringify(args)}\n`, delaiMs: 45_000 });
  let resultat: Record<string, unknown>;
  try {
    resultat = JSON.parse(r.sortie.trim().split("\n").pop() || "{}");
  } catch {
    throw new ErreurOrdinateur(`Le navigateur n'a pas répondu (${r.erreur.slice(0, 200)}).`);
  }
  // Le relevé sert à juger les clics suivants : on le garde.
  if (Array.isArray(resultat.elements)) {
    releves.set(
      userId,
      Object.fromEntries(
        (resultat.elements as { ref: string; role?: string; name?: string; type?: string }[]).map((e) => [
          e.ref,
          { role: e.role, nom: e.name, type: e.type },
        ])
      )
    );
  }
  return resultat;
}

export async function elementsDeLaPage(userId: string): Promise<Record<string, ElementDePage>> {
  return releves.get(userId) ?? {};
}

const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []): OutilDeclare => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } },
});

export function outilsOrdinateur(mode: ModeOrdinateur): OutilDeclare[] {
  if (mode === "aucun") return [];
  const outils: OutilDeclare[] = [
    fn("navigateur_ouvrir", "Ouvre une adresse dans le navigateur de l'ordinateur.", { url: { type: "string" } }, ["url"]),
    fn("navigateur_lire", "Lit la page ouverte : son texte et ses éléments interactifs, chacun avec une référence (e…).", {}),
    fn(
      "navigateur_agir",
      "Agit sur les éléments de la page par leur référence, lue juste avant avec navigateur_lire. Renvoie la page après coup.",
      {
        actions: {
          type: "array",
          maxItems: 12,
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["click", "fill", "type"] },
              ref: { type: "string" },
              text: { type: "string" },
            },
            required: ["kind", "ref"],
            additionalProperties: false,
          },
        },
      },
      ["actions"]
    ),
    fn("terminal", "Lance une commande bash dans le dossier de travail (~). Deux minutes au plus.", {
      commande: { type: "string" },
    }, ["commande"]),
    fn("fichiers", "Liste un dossier de l'ordinateur.", { chemin: { type: "string" } }),
    fn("fichier_lire", "Lit un fichier texte de l'ordinateur.", { chemin: { type: "string" } }, ["chemin"]),
    fn("fichier_ecrire", "Écrit un fichier texte sur l'ordinateur (le remplace s'il existe).", {
      chemin: { type: "string" },
      contenu: { type: "string" },
    }, ["chemin", "contenu"]),
    fn("demander_la_main", "Met la tâche en pause et demande à l'utilisateur de prendre la main sur l'écran : connexion à un compte, code reçu, captcha. Ouvre d'abord la bonne page avec navigateur_ouvrir. Reprend quand il clique « C'est fait ».", {
      raison: { type: "string", description: "Ce qu'il doit faire, en une phrase." },
    }, ["raison"]),
  ];
  if (mode === "ecran") {
    outils.push(
      fn("ecran_observer", "Regarde l'écran de l'ordinateur.", {}),
      fn(
        "ecran_agir",
        "Souris et clavier sur l'écran 1280×800, quand les outils du navigateur ne suffisent pas. Renvoie une capture après coup.",
        {
          actions: {
            type: "array",
            maxItems: 16,
            items: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["clic", "double_clic", "clic_droit", "deplacer", "taper", "touche", "defiler", "attendre"] },
                x: { type: "number" },
                y: { type: "number" },
                texte: { type: "string" },
                touche: { type: "string", description: "Ex. Return, ctrl+l, Escape." },
                sens: { type: "string", enum: ["haut", "bas"] },
                ms: { type: "number" },
              },
              required: ["type"],
              additionalProperties: false,
            },
          },
        },
        ["actions"]
      )
    );
  }
  return outils;
}

const texte = (args: Record<string, unknown>, cle: string) => (typeof args[cle] === "string" ? (args[cle] as string) : "");

/** Un chemin relatif part du dossier de travail ; un chemin absolu reste tel quel. */
const chemin = (brut: string) => (brut.startsWith("/") || brut.startsWith("~") ? brut.replace(/^~/, "/home/pinbot") : `/home/pinbot/${brut}`);

function couper(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max)}\n[… ${s.length - max} caractères coupés]` : s;
}

function xdotool(action: Record<string, unknown>): string[] | null {
  const x = Math.round(Number(action.x));
  const y = Math.round(Number(action.y));
  const position = Number.isFinite(x) && Number.isFinite(y) ? ["mousemove", String(x), String(y)] : [];
  switch (action.type) {
    case "clic":
      return ["xdotool", ...position, "click", "1"];
    case "double_clic":
      return ["xdotool", ...position, "click", "--repeat", "2", "1"];
    case "clic_droit":
      return ["xdotool", ...position, "click", "3"];
    case "deplacer":
      return position.length ? ["xdotool", ...position] : null;
    case "taper":
      return ["xdotool", "type", "--delay", "15", "--", texte(action, "texte")];
    case "touche":
      return ["xdotool", "key", "--", texte(action, "touche") || "Return"];
    case "defiler":
      return ["xdotool", ...position, "click", "--repeat", "5", action.sens === "haut" ? "4" : "5"];
    default:
      return null;
  }
}

export async function executerOutilOrdinateur(
  nom: string,
  args: Record<string, unknown>,
  ctx: ContexteOutil,
  mode: ModeOrdinateur
): Promise<ResultatOutil | null> {
  if (mode === "aucun") return null;
  const { userId } = ctx;
  try {
    const agitSurLEcran = ["navigateur_ouvrir", "navigateur_agir", "ecran_agir"].includes(nom);
    if (agitSurLEcran && (await controleUtilisateur(userId))) {
      return { texte: "L'utilisateur a la main sur l'écran. Attendez qu'il la rende avant d'agir dessus ; le terminal et les fichiers restent disponibles." };
    }

    switch (nom) {
      case "navigateur_ouvrir": {
        const r = await pagePilote(userId, "navigate", { url: texte(args, "url") });
        return { texte: r.ok ? `Ouvert : ${r.title} (${r.url}). Lisez la page avant d'agir.` : `Échec : ${r.error}` };
      }
      case "navigateur_lire": {
        const r = await pagePilote(userId, "snapshot", {});
        return { texte: r.ok ? `${r.title}\n${r.url}\n\n${couper(String(r.tree ?? ""), 14_000)}` : `Échec : ${r.error}` };
      }
      case "navigateur_agir": {
        const r = await pagePilote(userId, "act", { actions: args.actions });
        if (!r.ok) {
          return { texte: `Échec après ${r.completed ?? 0} action(s) : ${r.error}${r.uncertain ? " — l'effet de la dernière est incertain : relisez la page avant de recommencer." : ""}` };
        }
        return { texte: `Fait. Page : ${r.title}\n${r.url}\n\n${couper(String(r.tree ?? ""), 10_000)}` };
      }
      case "ecran_observer": {
        return { texte: "Capture jointe.", image: await capture(userId) };
      }
      case "ecran_agir": {
        const actions = Array.isArray(args.actions) ? (args.actions as Record<string, unknown>[]).slice(0, 16) : [];
        for (const action of actions) {
          if (action.type === "attendre") {
            await new Promise((r) => setTimeout(r, Math.min(Math.max(Number(action.ms) || 500, 100), 5_000)));
            continue;
          }
          const argv = xdotool(action);
          if (!argv) continue;
          const r = await executer(userId, argv, { delaiMs: 20_000 });
          if (r.code !== 0) return { texte: `Action « ${action.type} » impossible : ${r.erreur.slice(0, 300)}` };
        }
        await new Promise((r) => setTimeout(r, 400));
        return { texte: "Fait. Capture jointe.", image: await capture(userId) };
      }
      case "terminal": {
        const commande = texte(args, "commande");
        if (!commande.trim()) return { texte: "Commande vide." };
        const r = await executer(userId, ["bash", "-lc", commande], { delaiMs: 120_000 });
        const sortie = [r.sortie, r.erreur ? `[stderr]\n${r.erreur}` : ""].filter(Boolean).join("\n");
        return { texte: `Code de sortie ${r.code}${r.tronque ? " (interrompue ou tronquée)" : ""}\n${couper(sortie, SORTIE_TERMINAL)}` };
      }
      case "fichiers": {
        const r = await executer(userId, ["ls", "-la", "--time-style=long-iso", chemin(texte(args, "chemin") || ".")]);
        return { texte: r.code === 0 ? couper(r.sortie, 8_000) : `Échec : ${r.erreur.slice(0, 300)}` };
      }
      case "fichier_lire": {
        const r = await executer(userId, ["head", "-c", "200000", chemin(texte(args, "chemin"))]);
        return { texte: r.code === 0 ? couper(r.sortie, 30_000) : `Échec : ${r.erreur.slice(0, 300)}` };
      }
      case "fichier_ecrire": {
        const cible = chemin(texte(args, "chemin"));
        const r = await executer(userId, ["bash", "-c", 'mkdir -p "$(dirname "$1")" && cat > "$1"', "ecrire", cible], {
          entree: texte(args, "contenu"),
        });
        return { texte: r.code === 0 ? `Écrit : ${cible}` : `Échec : ${r.erreur.slice(0, 300)}` };
      }
      case "demander_la_main": {
        await assurerAllume(userId);
        return { texte: texte(args, "raison") || "Prenez la main sur l'écran, puis rendez-la.", pause: "attend_reprise" };
      }
      default:
        return null;
    }
  } catch (e) {
    if (e instanceof ErreurOrdinateur) return { texte: e.message };
    throw e;
  }
}

/** Éteint ce qui dort depuis dix minutes, et ce qui a épuisé ses heures. */
export async function mettreEnVeille() {
  if (!superviseurConfigure()) return;
  const allumes = await prisma.ordinateur.findMany({
    where: { etat: "allume" },
    include: { user: { select: { pinbot: { select: { id: true } } } } },
  });
  const maintenant = Date.now();
  for (const ordi of allumes) {
    if (ordi.controleJusqua && ordi.controleJusqua.getTime() > maintenant) continue;
    const inactif = !ordi.derniereActivite || maintenant - ordi.derniereActivite.getTime() > VEILLE_MS;
    const occupe = ordi.user.pinbot
      ? (await prisma.pinBotTache.count({ where: { pinbotId: ordi.user.pinbot.id, statut: "en_cours" } })) > 0
      : false;
    if (inactif && !occupe) await eteindre(ordi.userId);
  }
}

export async function eteindre(userId: string) {
  try {
    await superviseur.eteindre(userId);
  } catch (e) {
    journal.avert("PinBot : extinction refusée par le superviseur", e);
  }
  await prisma.$transaction([
    prisma.ordinateur.updateMany({ where: { userId }, data: { etat: "arrete", controleBail: null, controleJusqua: null } }),
    prisma.sessionOrdinateur.updateMany({ where: { userId, fin: null }, data: { fin: new Date() } }),
  ]);
}

/** Supprime l'ordinateur et tout son contenu : fin d'abonnement, compte supprimé. */
export async function detruireOrdinateur(userId: string) {
  if (superviseurConfigure()) {
    await superviseur.detruire(userId);
  }
  await prisma.$transaction([
    prisma.ordinateur.deleteMany({ where: { userId } }),
    prisma.sessionOrdinateur.updateMany({ where: { userId, fin: null }, data: { fin: new Date() } }),
  ]);
}

/* ─── Ce que l'onglet Ordinateur montre et permet ──────────────────────── */

const DUREE_PRISE_MS = 15 * 60_000;

/** L'adresse de la passerelle d'écran, telle que le navigateur la voit. */
const BASE_ECRAN = (process.env.PINBOT_ECRAN_URL ?? "/ecran").replace(/\/$/, "");

function urlEcran(contenu: ContenuJeton) {
  const jeton = sceller(contenu, process.env.PINBOT_ECRAN_SECRET ?? "");
  // Le chemin du websocket est relatif à l'hôte de la passerelle, sans
  // barre initiale : la page d'écran le recolle à `location.host`.
  const cheminWs = `${new URL(`${BASE_ECRAN}/${jeton}/websockify`, "http://x").pathname.slice(1)}`;
  return `${BASE_ECRAN}/${jeton}/pinbot.html?chemin=${encodeURIComponent(cheminWs)}${contenu.m === "vue" ? "&lecture=1" : ""}`;
}

export type EtatOrdinateur = {
  disponible: boolean;
  etat: "arrete" | "demarrage" | "allume";
  minutesRestantes: number;
  /** Échéance de la prise en main, si l'utilisateur la tient. */
  controleJusqua: string | null;
  ecran: string | null;
};

export async function etatOrdinateur(userId: string, droits: DroitsPinBot): Promise<EtatOrdinateur> {
  const disponible = superviseurConfigure() && aUnOrdinateur(droits) && Boolean(process.env.PINBOT_ECRAN_SECRET);
  const ordi = await prisma.ordinateur.findUnique({ where: { userId } });
  const minutes = aUnOrdinateur(droits) ? await minutesRestantes(userId, droits!.pinbotHeuresMois) : 0;
  const controle = ordi?.controleJusqua && ordi.controleJusqua > new Date() ? ordi : null;
  let ecran: string | null = null;
  if (disponible && ordi?.etat === "allume") {
    const { port } = await superviseur.etat(userId);
    if (port) {
      ecran = urlEcran(
        controle
          ? { u: userId, p: port, m: "controle", g: ordi.generation, b: ordi.controleBail!, e: controle.controleJusqua!.getTime() }
          : { u: userId, p: port, m: "vue", g: ordi.generation, e: Date.now() + DUREE_JETON_MS }
      );
    }
  }
  return {
    disponible,
    etat: (ordi?.etat as EtatOrdinateur["etat"]) ?? "arrete",
    minutesRestantes: Math.max(0, minutes),
    controleJusqua: controle ? controle.controleJusqua!.toISOString() : null,
    ecran,
  };
}

/** Allumé à la demande de l'utilisateur, avec les mêmes garde-fous que pour le bot. */
export async function allumerOrdinateur(userId: string, droits: DroitsPinBot) {
  if (!aUnOrdinateur(droits)) throw new ErreurOrdinateur("Votre forfait n'inclut pas d'heures d'ordinateur.");
  if ((await minutesRestantes(userId, droits!.pinbotHeuresMois)) <= 0) {
    throw new ErreurOrdinateur("Vos heures d'ordinateur du mois sont épuisées.");
  }
  await assurerAllume(userId);
}

/** L'utilisateur prend la souris et le clavier pour quinze minutes. */
export async function prendreLaMain(userId: string, droits: DroitsPinBot) {
  await allumerOrdinateur(userId, droits);
  await assurerNavigateur(userId);
  await prisma.ordinateur.update({
    where: { userId },
    data: {
      controleBail: randomBytes(16).toString("hex"),
      controleJusqua: new Date(Date.now() + DUREE_PRISE_MS),
      derniereActivite: new Date(),
    },
  });
}

/**
 * L'utilisateur rend la main. Une tâche qui attendait cette reprise repart :
 * c'est le geste qui la débloque.
 */
export async function rendreLaMain(userId: string) {
  await prisma.ordinateur.updateMany({ where: { userId }, data: { controleBail: null, controleJusqua: null, derniereActivite: new Date() } });
  const bot = await prisma.pinBot.findUnique({ where: { userId }, select: { id: true } });
  if (!bot) return null;
  const tache = await prisma.pinBotTache.findFirst({ where: { pinbotId: bot.id, statut: "attend_reprise" } });
  if (!tache) return null;
  await prisma.pinBotTache.updateMany({ where: { id: tache.id, statut: "attend_reprise" }, data: { statut: "en_file" } });
  return { pinbotId: bot.id, tacheId: tache.id };
}

export { ErreurOrdinateur };

/* ─── Fichiers ─────────────────────────────────────────────────────────── */

/** Un chemin choisi depuis l'interface : toujours sous le dossier du compte. */
export function cheminDuDossier(relatif: string): string | null {
  const morceaux = relatif.split("/").filter((m) => m && m !== ".");
  if (morceaux.some((m) => m === "..")) return null;
  return ["/home/pinbot", ...morceaux].join("/");
}

export async function listerFichiers(userId: string, relatif: string) {
  const cible = cheminDuDossier(relatif);
  if (!cible) throw new ErreurOrdinateur("Chemin refusé.");
  await assurerAllume(userId);
  // Une ligne par entrée, séparée par des tabulations : type, taille, date, nom.
  const r = await superviseur.executer(userId, [
    "find", cible, "-mindepth", "1", "-maxdepth", "1", "-not", "-name", ".*",
    "-printf", "%y\\t%s\\t%TY-%Tm-%Td %TH:%TM\\t%f\\n",
  ]);
  if (r.code !== 0) throw new ErreurOrdinateur("Dossier introuvable.");
  return r.sortie
    .split("\n")
    .filter(Boolean)
    .map((ligne) => {
      const [type, taille, date, ...nom] = ligne.split("\t");
      return { nom: nom.join("\t"), dossier: type === "d", taille: Number(taille), date };
    })
    .sort((a, b) => Number(b.dossier) - Number(a.dossier) || a.nom.localeCompare(b.nom, "fr"));
}

export async function lireFichier(userId: string, relatif: string) {
  const cible = cheminDuDossier(relatif);
  if (!cible) throw new ErreurOrdinateur("Chemin refusé.");
  await assurerAllume(userId);
  const r = await superviseur.executer(userId, ["head", "-c", String(4 * 1024 * 1024), cible], { binaire: true });
  if (r.code !== 0) throw new ErreurOrdinateur("Fichier illisible.");
  return Buffer.from(r.sortie, "base64");
}

export async function deposerFichier(userId: string, relatif: string, contenu: Buffer) {
  const cible = cheminDuDossier(relatif);
  if (!cible) throw new ErreurOrdinateur("Chemin refusé.");
  await assurerAllume(userId);
  const r = await superviseur.executer(userId, ["bash", "-c", 'mkdir -p "$(dirname "$1")" && cat > "$1"', "deposer", cible], {
    entreeBase64: contenu.toString("base64"),
  });
  if (r.code !== 0) throw new ErreurOrdinateur("Le fichier n'a pas pu être déposé.");
}
