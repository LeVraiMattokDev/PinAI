import bcrypt from "bcryptjs";
import { currentUserId } from "@/lib/auth";
import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { detruireOrdinateur } from "@/lib/pinbot/ordinateur";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { stripe, stripeEnabled } from "@/lib/stripe";

/**
 * Suppression définitive du compte.
 *
 * Les conversations, messages, notes de mémoire, sessions et comptes liés
 * partent avec, via les cascades déclarées dans le schéma. Le client doit
 * confirmer explicitement en renvoyant l'adresse e-mail du compte.
 */
export async function DELETE(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  // Un geste définitif qui résilie un abonnement au passage : deux bornes,
  // contre une session volée qu'on essaierait de vider par tâtonnements.
  const verdict = rateLimit(`compte-suppression:${userId}`, 5, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, "Trop de tentatives. Réessayez plus tard.");
  }
  const parIp = rateLimit(`compte-suppression-ip:${clientIp(request)}`, 10, 60 * 60 * 1000);
  if (!parIp.ok) {
    return tooManyRequests(parIp, "Trop de tentatives depuis cette connexion.");
  }

  const body = (await request.json().catch(() => null)) as {
    confirmEmail?: string;
    password?: string;
  } | null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, stripeCustomerId: true, passwordHash: true },
  });
  if (!user) return Response.json({ error: "Compte introuvable." }, { status: 404 });

  if (body?.confirmEmail?.trim().toLowerCase() !== user.email.toLowerCase()) {
    return Response.json(
      { error: "L'adresse saisie ne correspond pas au compte." },
      { status: 400 }
    );
  }

  // L'adresse est affichée à l'écran : la ressaisir ne prouve rien de plus
  // qu'un onglet resté ouvert. Le mot de passe, lui, prouve la possession du
  // compte. Les comptes Google n'en ont pas localement : pour eux, la
  // confirmation par adresse reste le seul contrôle possible ici.
  if (user.passwordHash) {
    const motDePasse = typeof body?.password === "string" ? body.password : "";
    if (!motDePasse || !(await bcrypt.compare(motDePasse, user.passwordHash))) {
      return Response.json(
        {
          error: "Saisissez votre mot de passe actuel pour confirmer la suppression.",
          code: "MOT_DE_PASSE_REQUIS",
        },
        { status: 403 },
      );
    }
  }

  // `Organization.ownerId` est en RESTRICT : sans ce contrôle, la suppression
  // échouerait au dernier moment, après avoir déjà effacé les réglages.
  const equipes = await prisma.organization.count({ where: { ownerId: userId } });
  if (equipes) {
    return Response.json(
      {
        error:
          "Supprimez vos équipes avant de fermer votre compte : vous en êtes le propriétaire.",
      },
      { status: 409 },
    );
  }

  // L'identifiant client Stripe part avec le compte : passé ce point, plus
  // personne ne peut arrêter le prélèvement. On résilie donc d'abord, et on
  // renonce à supprimer si Stripe refuse — mieux vaut un message d'erreur
  // qu'un abonnement orphelin qui continue de débiter.
  if (user.stripeCustomerId && stripeEnabled) {
    try {
      const abonnements = await stripe().subscriptions.list({
        customer: user.stripeCustomerId,
        status: "all",
        limit: 100,
      });
      for (const abonnement of abonnements.data) {
        if (abonnement.status === "canceled") continue;
        await stripe().subscriptions.cancel(abonnement.id);
      }
    } catch (error) {
      journal.erreur(`Résiliation Stripe impossible avant suppression de ${userId}`, error);
      return Response.json(
        {
          error:
            "Votre abonnement n'a pas pu être résilié : le compte n'a pas été supprimé. Réessayez dans un instant.",
        },
        { status: 502 },
      );
    }
  }

  // L'ordinateur de PinBot vit hors de la base : son conteneur et son dossier
  // ne partiraient pas avec la cascade. Il est détruit d'abord.
  await detruireOrdinateur(userId).catch((e) => journal.erreur("Ordinateur PinBot non détruit à la suppression du compte", e));

  // Les deux écritures ensemble : un échec de la seconde laissait jusqu'ici un
  // compte indélébile et sans réglages.
  await prisma.$transaction([
    prisma.userSettings.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);

  return Response.json({ ok: true });
}
