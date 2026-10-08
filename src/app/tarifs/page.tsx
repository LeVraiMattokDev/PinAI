import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { auth } from "@/lib/auth";
import { FUSEAU } from "@/lib/dates";
import { langue } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { T_TARIFS } from "@/lib/textes/tarifs";
import { formatPrice } from "@/lib/format";
import { forfaitEnLangue } from "@/lib/textes-base-rules";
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

export async function generateMetadata(): Promise<Metadata> {
  const t = T_TARIFS[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/tarifs");
}

/** Les textes de l'encadré étudiant, tels que le document de la page les donne. */
type TexteEtudiant = {
  etudiantTitre?: string;
  etudiantTexte?: string;
  etudiantBouton?: string;
  etudiantNote?: string;
};

// Les forfaits sont administrables : la page ne peut pas être figée au build.
export const dynamic = "force-dynamic";

export default async function TarifsPage() {
  const session = await auth();
  const lng = await langue();

  const [content, plansBruts, entitlement, offre, demande] = await Promise.all([
    getDoc<TarifsContent & TexteEtudiant>("tarifs", lng),
    prisma.plan.findMany({
      where: { isPublic: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
    session?.user?.id ? resolveUserEntitlement(session.user.id) : null,
    offreEtudiante(),
    session?.user?.id ? demandeDe(session.user.id) : null,
  ]);
  const volumes = volumesRelatifs(plansBruts.map((p) => p.budgetMensuelCents), lng);
  // Accroche, avantages, badge et période dans la langue de la visite.
  const plans = plansBruts.map((p) => forfaitEnLangue(p, lng));
  // offreEtudiante() lit le document en français : seuls la remise et
  // l'interrupteur y comptent, les phrases suivent la langue de la page.
  const offreAffichee = {
    ...offre,
    titre: content.etudiantTitre?.trim() || offre.titre,
    texte: content.etudiantTexte?.trim() || offre.texte,
    bouton: content.etudiantBouton?.trim() || offre.bouton,
    note: content.etudiantNote?.trim() || offre.note,
  };
  const finDroit = demande?.fin
    ? new Intl.DateTimeFormat(localeIntl(lng), { timeZone: FUSEAU, day: "numeric", month: "long", year: "numeric" }).format(demande.fin)
    : null;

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
        offre={offreAffichee}
        demande={etatDemande(demande)}
        motifRefus={demande?.motif ?? null}
        finDroit={finDroit}
        plans={plans.map((p, i) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          priceMonthlyCents: p.priceMonthlyCents,
          priceYearlyCents: p.priceYearlyCents,
          currency: p.currency,
          priceMonthly: formatPrice(p.priceMonthlyCents, p.currency, lng),
          priceYearly:
            p.priceYearlyCents === null
              ? null
              : formatPrice(p.priceYearlyCents, p.currency, lng),
          perLabel: p.perLabel,
          perLabelYearly: p.perLabelYearly,
          features: p.features,
          badge: p.badge,
          highlighted: p.highlighted,
          free: p.priceMonthlyCents === 0 && !p.stripePriceMonthly,
          purchasable: Boolean(p.stripePriceMonthly || p.stripePriceYearly),
          etudiantEligible: p.etudiantEligible,
          volume: volumes[i],
          pinbot: p.pinbotInclus,
          heuresOrdinateur: p.pinbotInclus ? p.pinbotHeuresMois : 0,
        }))}
      />
    </SiteShell>
  );
}
