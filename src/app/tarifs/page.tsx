import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { auth } from "@/lib/auth";
import { dateLongue } from "@/lib/dates";
import { formatPrice } from "@/lib/format";
import { getDoc } from "@/lib/cms/content";
import { offreEtudiante } from "@/lib/etudiant";
import { demandeDe } from "@/lib/etudiant-demande";
import { etatDemande } from "@/lib/etudiant-etat";
import { prisma } from "@/lib/prisma";
import { resolveUserEntitlement } from "@/lib/entitlement";
import {
  TarifsView,
  type TarifsContent,
} from "@/components/views/TarifsView";
import { metaPage } from "@/lib/metadonnees";
import { volumesRelatifs } from "@/lib/tarifs-rules";
import { DonneesStructurees } from "@/components/site/DonneesStructurees";
import { jsonLd, logiciel, questionsFrequentes } from "@/lib/donnees-structurees";

export const metadata: Metadata = metaPage(
  "Tarifs",
  "Les forfaits PinAI, ce qu'ils incluent et ce qu'ils coûtent. Un compte gratuit pour essayer, sans carte bancaire.",
  "/tarifs",
);

// Les forfaits sont administrables : la page ne peut pas être figée au build.
export const dynamic = "force-dynamic";

export default async function TarifsPage() {
  const session = await auth();

  const [content, plans, entitlement, offre, demande] = await Promise.all([
    getDoc<TarifsContent>("tarifs"),
    prisma.plan.findMany({
      where: { isPublic: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    session?.user?.id ? resolveUserEntitlement(session.user.id) : null,
    offreEtudiante(),
    session?.user?.id ? demandeDe(session.user.id) : null,
  ]);
  const volumes = volumesRelatifs(plans.map((p) => p.budgetMensuelCents));

  return (
    <SiteShell active="tarifs">
      {/* Les deux blocs décrivent ce que cette page affiche réellement : les
          forfaits viennent des mêmes lignes que la grille, la FAQ des mêmes
          entrées que l'accordéon. Un balisage qui promettrait autre chose se
          paierait en pénalité. */}
      <DonneesStructurees>
        {jsonLd(
          logiciel(
            content.intro,
            plans.map((p) => ({
              name: p.name,
              priceMonthlyCents: p.priceMonthlyCents,
              currency: p.currency,
            })),
          ),
        )}
      </DonneesStructurees>
      {content.faq.length > 0 ? (
        <DonneesStructurees>{jsonLd(questionsFrequentes(content.faq))}</DonneesStructurees>
      ) : null}
      <TarifsView
        content={content}
        isAuthenticated={Boolean(session?.user?.id)}
        currentPlanId={entitlement?.planId ?? null}
        offre={offre}
        demande={etatDemande(demande)}
        motifRefus={demande?.motif ?? null}
        finDroit={demande?.fin ? dateLongue(demande.fin) : null}
        plans={plans.map((p, i) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          priceMonthlyCents: p.priceMonthlyCents,
          priceYearlyCents: p.priceYearlyCents,
          currency: p.currency,
          priceMonthly: formatPrice(p.priceMonthlyCents, p.currency),
          priceYearly:
            p.priceYearlyCents === null
              ? null
              : formatPrice(p.priceYearlyCents, p.currency),
          perLabel: p.perLabel,
          perLabelYearly: p.perLabelYearly,
          features: p.features,
          badge: p.badge,
          highlighted: p.highlighted,
          free: p.priceMonthlyCents === 0 && !p.stripePriceMonthly,
          purchasable: Boolean(p.stripePriceMonthly || p.stripePriceYearly),
          etudiantEligible: p.etudiantEligible,
          volume: volumes[i],
          images: p.imageQuota,
          pinbot: p.pinbotInclus,
          heuresOrdinateur: p.pinbotInclus ? p.pinbotHeuresMois : 0,
        }))}
      />
    </SiteShell>
  );
}
