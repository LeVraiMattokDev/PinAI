import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { fermerLesAutres } from "@/lib/appareils";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { journal } from "@/lib/journal";
import { sendEmailVerification } from "@/lib/mail";
import { aUnOrdinateur } from "@/lib/pinbot/acces-rules";
import { ajouterEvenement } from "@/lib/pinbot/journal";
import { detruireOrdinateur, eteindre, minutesRestantes } from "@/lib/pinbot/ordinateur";
import { ACTIFS } from "@/lib/pinbot/taches-rules";
import { prisma } from "@/lib/prisma";
import { issueToken } from "@/lib/tokens";

type Params = { params: Promise<{ id: string }> };

/**
 * Tout ce qu'un administrateur gère sur un compte, en un écran : forfait et
 * échéance, heures d'ordinateur, PinBot, sécurité.
 *
 * Le contenu des tâches PinBot n'est pas montré — leur état, leur origine
 * et leurs erreurs suffisent pour dépanner, sans lire ce que la personne a
 * demandé à son agent.
 */
export async function GET(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

  // D'abord les droits : leur lecture applique une échéance passée, et le
  // compte relu ensuite montre alors le forfait tel qu'il est vraiment.
  const droits = await resolveUserEntitlement(id);
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      email: true,
      planId: true,
      planJusqua: true,
      passwordHash: true,
      totpActif: true,
      settings: { select: { emailVerified: true } },
      subscription: { select: { status: true } },
      pinbot: { select: { id: true } },
      ordinateur: { select: { etat: true, derniereActivite: true } },
    },
  });
  if (!user) return Response.json({ error: "Compte introuvable." }, { status: 404 });

  const [forfaits, appareils, ajustements, taches, routines] = await Promise.all([
    prisma.plan.findMany({ orderBy: [{ position: "asc" }], select: { id: true, name: true, isPublic: true } }),
    prisma.device.count({ where: { userId: id, revokedAt: null } }),
    prisma.ordinateurAjustement.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 5, select: { minutes: true, raison: true, createdAt: true } }),
    user.pinbot
      ? prisma.pinBotTache.findMany({ where: { pinbotId: user.pinbot.id }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, statut: true, declencheur: true, tours: true, erreur: true, createdAt: true, fin: true } })
      : [],
    user.pinbot
      ? prisma.pinBotRoutine.findMany({ where: { pinbotId: user.pinbot.id }, orderBy: { createdAt: "desc" }, select: { id: true, nom: true, active: true, prochaineExecution: true } })
      : [],
  ]);

  return Response.json({
    compte: {
      email: user.email,
      planId: user.planId,
      planJusqua: user.planJusqua,
      forfaitEffectif: droits.plan?.name ?? null,
      viaEquipe: droits.source === "organization" ? droits.organizationName : null,
      abonnementStripe: user.subscription?.status ?? null,
      motDePasse: Boolean(user.passwordHash),
      doubleAuth: user.totpActif,
      emailConfirme: Boolean(user.settings?.emailVerified),
      appareils,
    },
    forfaits,
    ordinateur: {
      heuresMois: droits.plan?.pinbotHeuresMois ?? 0,
      minutesRestantes: aUnOrdinateur(droits.plan) ? Math.max(0, await minutesRestantes(id, droits.plan!.pinbotHeuresMois)) : 0,
      etat: user.ordinateur?.etat ?? "absent",
      derniereActivite: user.ordinateur?.derniereActivite ?? null,
      ajustements,
    },
    pinbot: { actif: Boolean(user.pinbot), taches, routines },
  });
}

const actions = z.discriminatedUnion("action", [
  z.object({ action: z.literal("heures"), heures: z.number().min(-200).max(200), raison: z.string().max(200).optional() }),
  z.object({ action: z.literal("forfait"), planId: z.string().min(1), jusqua: z.string().datetime().nullable() }),
  z.object({ action: z.literal("arreterTache"), tacheId: z.string().min(1) }),
  z.object({ action: z.literal("eteindre") }),
  z.object({ action: z.literal("reinitialiser") }),
  z.object({ action: z.literal("desactiver2fa") }),
  z.object({ action: z.literal("deconnecter") }),
  z.object({ action: z.literal("renvoyerConfirmation") }),
]);

export async function POST(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;
  const parsed = actions.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Action invalide." }, { status: 400 });
  const a = parsed.data;

  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, pinbot: { select: { id: true } }, subscription: { select: { status: true } } } });
  if (!user) return Response.json({ error: "Compte introuvable." }, { status: 404 });
  journal.info(`Console : ${a.action} sur ${id} par ${guard.adminId}`);

  switch (a.action) {
    case "heures": {
      const minutes = Math.round(a.heures * 60);
      if (minutes === 0) return Response.json({ error: "Indiquez un nombre d'heures non nul." }, { status: 400 });
      await prisma.ordinateurAjustement.create({ data: { userId: id, minutes, raison: a.raison?.trim() || null, auteurId: guard.adminId } });
      break;
    }
    case "forfait": {
      const plan = await prisma.plan.findUnique({ where: { id: a.planId }, select: { id: true } });
      if (!plan) return Response.json({ error: "Forfait introuvable." }, { status: 404 });
      const jusqua = a.jusqua ? new Date(a.jusqua) : null;
      if (jusqua && jusqua <= new Date()) return Response.json({ error: "L'échéance doit être dans le futur." }, { status: 400 });
      await prisma.user.update({ where: { id }, data: { planId: plan.id, planJusqua: jusqua } });
      // Un abonnement Stripe actif réécrit le forfait à son prochain
      // événement : on le dit plutôt que de laisser croire que ça tiendra.
      if (["active", "trialing", "past_due"].includes(user.subscription?.status ?? "")) {
        return Response.json({ ok: true, avertissement: "Ce compte a un abonnement Stripe actif : Stripe remettra son forfait payé au prochain renouvellement." });
      }
      break;
    }
    case "arreterTache": {
      if (!user.pinbot) return Response.json({ error: "Ce compte n'a pas de PinBot." }, { status: 404 });
      const r = await prisma.pinBotTache.updateMany({
        where: { id: a.tacheId, pinbotId: user.pinbot.id, statut: { in: [...ACTIFS] } },
        data: { statut: "annulee", fin: new Date(), bailDe: null, bailJusqua: null },
      });
      if (r.count === 0) return Response.json({ error: "Cette tâche n'est plus en cours." }, { status: 409 });
      await prisma.pinBotAccord.updateMany({ where: { tacheId: a.tacheId, statut: "en_attente" }, data: { statut: "refuse", decideAt: new Date() } });
      await ajouterEvenement(user.pinbot.id, "tache", { statut: "annulee" }, a.tacheId);
      break;
    }
    case "eteindre":
      await eteindre(id);
      break;
    case "reinitialiser":
      // Efface l'ordinateur et son dossier ; le prochain allumage repart d'une machine neuve.
      await detruireOrdinateur(id);
      break;
    case "desactiver2fa":
      await prisma.user.update({ where: { id }, data: { totpActif: false, totpSecret: null, totpDernierPas: null, totpCodesSecours: [] } });
      break;
    case "deconnecter":
      await fermerLesAutres(id, null);
      break;
    case "renvoyerConfirmation": {
      const token = await issueToken(id, "EMAIL_VERIFICATION");
      await sendEmailVerification(user.email, token);
      break;
    }
  }
  return Response.json({ ok: true });
}
