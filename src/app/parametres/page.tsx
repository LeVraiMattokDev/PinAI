import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { listerAppareils } from "@/lib/appareils";
import { listMemories } from "@/lib/memory";
import { modelSettings } from "@/lib/cms/model";
import { prisma } from "@/lib/prisma";
import { quotaFor } from "@/lib/usage";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { ParametresView } from "@/components/views/ParametresView";
import { FUSEAU } from "@/lib/dates";

export const metadata: Metadata = { title: "Paramètres" };

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "long",
});
const fullDate = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  day: "numeric",
  month: "long",
  year: "numeric",
});

/**
 * « il y a deux heures ». Une date exacte ne dit rien pour reconnaître une
 * session : ce qu'on cherche, c'est si elle a servi tout à l'heure ou en mars.
 */
function relatif(quand: Date): string {
  const minutes = Math.round((Date.now() - quand.getTime()) / 60000);
  if (minutes < 2) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} minutes`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} heure${heures > 1 ? "s" : ""}`;
  const jours = Math.round(heures / 24);
  if (jours < 31) return `il y a ${jours} jour${jours > 1 ? "s" : ""}`;
  return `le ${dayFormat.format(quand)}`;
}

/** Phrase d'état de l'abonnement, en français et sans jargon Stripe. */
function statusLabel(
  status: string | undefined,
  periodEnd: Date | null,
  cancelAtPeriodEnd: boolean,
  hasPlan: boolean
) {
  if (!status) {
    return hasPlan
      ? "Forfait attribué manuellement, sans abonnement payant."
      : "Aucun forfait. Les limites par défaut s'appliquent.";
  }
  const end = periodEnd ? fullDate.format(periodEnd) : null;

  switch (status) {
    case "active":
    case "trialing":
      return cancelAtPeriodEnd
        ? `Résilié, actif jusqu'au ${end ?? "terme en cours"}.`
        : end
          ? `Prochain renouvellement le ${end}.`
          : "Abonnement actif.";
    case "past_due":
      return "Dernier paiement en échec. Mettez à jour votre moyen de paiement.";
    case "canceled":
      return "Abonnement résilié.";
    case "incomplete":
    case "incomplete_expired":
      return "Paiement inachevé.";
    default:
      return `État de l'abonnement : ${status}.`;
  }
}

export default async function ParametresPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  // « securite » mène au bloc de double authentification, dans l'onglet Compte.
  const { onglet } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/parametres");
  const userId = session.user.id;

  const [memories, settings, quota, account, model, appareils, droits] =
    await Promise.all([
      listMemories(userId),
      prisma.userSettings.upsert({
        where: { userId },
        create: { userId },
        update: {},
      }),
      quotaFor(userId),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          stripeCustomerId: true,
          // Sert uniquement à savoir s'il faut demander le mot de passe avant
          // de supprimer le compte : les comptes Google n'en ont pas
          // localement. L'empreinte ne quitte jamais le serveur, seule la
          // réponse « oui / non » descend jusqu'à la vue.
          passwordHash: true,
          totpActif: true,
          role: true,
          plan: {
            select: {
              name: true,
              priceMonthlyCents: true,
              currency: true,
              perLabel: true,
            },
          },
          subscription: {
            select: {
              status: true,
              currentPeriodEnd: true,
              cancelAtPeriodEnd: true,
            },
          },
        },
      }),
      modelSettings(),
      listerAppareils(userId),
      resolveUserEntitlement(userId),
    ]);

  const plan = account?.plan ?? null;
  // Le forfait qui s'applique est le meilleur entre l'abonnement personnel et
  // les sièges d'équipe. Afficher le personnel faisait lire « Lite » à qui
  // reçoit Pro par son équipe : l'inverse de ce que l'app lui accorde.
  const parEquipe = droits.source === "organization" ? droits : null;

  return (
    <ParametresView
      user={{
        name: session.user.name ?? null,
        email: session.user.email ?? "",
      }}
      memories={memories.map((m) => ({
        id: m.id,
        content: m.content,
        source: m.source,
        meta:
          m.source === "AI"
            ? `Ajouté par PinAI · ${dayFormat.format(m.createdAt)}`
            : `Ajouté par vous · ${dayFormat.format(m.createdAt)}`,
      }))}
      isAdmin={session.user.role === "ADMIN"}
      aMotDePasse={Boolean(account?.passwordHash)}
      ongletInitial={onglet === "securite" ? "account" : onglet === "abonnement" ? "billing" : undefined}
      doubleAuth={{
        active: Boolean(account?.totpActif),
        possible: Boolean(account?.passwordHash),
        exigeePourAdmin: account?.role === "ADMIN",
      }}
      emailVerified={settings.emailVerified}
      memoryEnabled={settings.memoryEnabled}
      historyEnabled={settings.historyEnabled}
      quotaWarn80={settings.quotaWarn80}
      quotaWarn95={settings.quotaWarn95}
      emailNews={settings.emailNews}
      appareils={appareils.map((a) => ({
        id: a.id,
        label: a.label,
        ip: a.ip,
        vu:
          a.id === session.user.deviceId
            ? "Actif maintenant"
            : `Vu ${relatif(a.lastSeenAt)}`,
        depuis: dayFormat.format(a.createdAt),
        courant: a.id === session.user.deviceId,
      }))}
      importInvite={model.importInvite}
      dernierImport={
        settings.memoryImportedAt
          ? fullDate.format(settings.memoryImportedAt)
          : null
      }
      billing={{
        planName: droits.plan?.name ?? plan?.name ?? null,
        viaEquipe: parEquipe?.organizationName ?? null,
        // Ce qui reste facturé à titre personnel quand l'équipe fournit mieux.
        personnel:
          parEquipe &&
          plan &&
          plan.priceMonthlyCents > 0 &&
          ["active", "trialing", "past_due"].includes(account?.subscription?.status ?? "") &&
          !account?.subscription?.cancelAtPeriodEnd
            ? `${plan.name} · ${formatPrice(plan.priceMonthlyCents, plan.currency)} ${plan.perLabel}`
            : null,
        priceLabel:
          !parEquipe && plan && plan.priceMonthlyCents > 0
            ? `${formatPrice(plan.priceMonthlyCents, plan.currency)} ${plan.perLabel}`
            : null,
        statusLabel: statusLabel(
          account?.subscription?.status,
          account?.subscription?.currentPeriodEnd ?? null,
          account?.subscription?.cancelAtPeriodEnd ?? false,
          Boolean(plan)
        ),
        hasCustomer: Boolean(account?.stripeCustomerId),
        quotaPercent: quota.percent,
        unlimited: quota.unlimited,
        renewal: dayFormat.format(quota.resetAt),
      }}
    />
  );
}
