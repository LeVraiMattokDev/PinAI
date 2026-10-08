import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { periodeEnLangue } from "@/lib/textes-base-rules";
import { listerAppareils } from "@/lib/appareils";
import { listMemories } from "@/lib/memory";
import { modelSettings } from "@/lib/cms/model";
import { prisma } from "@/lib/prisma";
import { quotaFor } from "@/lib/usage";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { ParametresView } from "@/components/views/ParametresView";
import { FUSEAU } from "@/lib/dates";
import { langue, textesServeur } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { T_PARAMETRES_PAGE } from "@/lib/textes/parametres";

type TextesPage = (typeof T_PARAMETRES_PAGE)["fr"];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await textesServeur(T_PARAMETRES_PAGE)).titre };
}

/** Les deux formats de date de la page, dans la langue de la requête. */
function formats(locale: string) {
  return {
    dayFormat: new Intl.DateTimeFormat(locale, { timeZone: FUSEAU, day: "numeric", month: "long" }),
    fullDate: new Intl.DateTimeFormat(locale, { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" }),
  };
}

/**
 * « il y a deux heures ». Une date exacte ne dit rien pour reconnaître une
 * session : ce qu'on cherche, c'est si elle a servi tout à l'heure ou en mars.
 */
function relatif(quand: Date, t: TextesPage, dayFormat: Intl.DateTimeFormat): string {
  const minutes = Math.round((Date.now() - quand.getTime()) / 60000);
  if (minutes < 2) return t.alInstant;
  if (minutes < 60) return t.ilYaMinutes(minutes);
  const heures = Math.round(minutes / 60);
  if (heures < 24) return t.ilYaHeures(heures);
  const jours = Math.round(heures / 24);
  if (jours < 31) return t.ilYaJours(jours);
  return t.le(dayFormat.format(quand));
}

/** Phrase d'état de l'abonnement, sans jargon Stripe. */
function statusLabel(
  t: TextesPage["statut"],
  fullDate: Intl.DateTimeFormat,
  status: string | undefined,
  periodEnd: Date | null,
  cancelAtPeriodEnd: boolean,
  hasPlan: boolean
) {
  if (!status) return hasPlan ? t.manuel : t.aucun;
  const end = periodEnd ? fullDate.format(periodEnd) : null;

  switch (status) {
    case "active":
    case "trialing":
      return cancelAtPeriodEnd
        ? t.resilie(end)
        : end
          ? t.renouvellement(end)
          : t.actif;
    case "past_due":
      return t.enRetard;
    case "canceled":
      return t.annule;
    case "incomplete":
    case "incomplete_expired":
      return t.inacheve;
    default:
      return t.autre(status);
  }
}

export default async function ParametresPage({ searchParams }: { searchParams: Promise<{ onglet?: string; paiement?: string }> }) {
  // « securite » mène au bloc de double authentification, dans l'onglet Compte.
  const { onglet, paiement } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/parametres");
  const userId = session.user.id;
  const t = await textesServeur(T_PARAMETRES_PAGE);
  const lg = await langue();
  const { dayFormat, fullDate } = formats(localeIntl(lg));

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
            ? t.ajouteParPinAI(dayFormat.format(m.createdAt))
            : t.ajouteParVous(dayFormat.format(m.createdAt)),
      }))}
      isAdmin={session.user.role === "ADMIN"}
      aMotDePasse={Boolean(account?.passwordHash)}
      ongletInitial={onglet === "securite" ? "account" : onglet === "abonnement" || paiement === "ok" ? "billing" : undefined}
      paiementReussi={paiement === "ok"}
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
            ? t.actifMaintenant
            : t.vu(relatif(a.lastSeenAt, t, dayFormat)),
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
            ? `${plan.name} · ${formatPrice(plan.priceMonthlyCents, plan.currency, lg)} ${periodeEnLangue(plan.perLabel, lg)}`
            : null,
        priceLabel:
          !parEquipe && plan && plan.priceMonthlyCents > 0
            ? `${formatPrice(plan.priceMonthlyCents, plan.currency, lg)} ${periodeEnLangue(plan.perLabel, lg)}`
            : null,
        statusLabel: statusLabel(
          t.statut,
          fullDate,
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
