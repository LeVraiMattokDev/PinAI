import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { ChatIllustration } from "@/components/ui/illustrations";
import { getDoc } from "@/lib/cms/content";
import { catalogueDesAssistants } from "@/lib/personas";
import {
  multiplicateur,
  niveauDeConsommation,
} from "@/lib/personas-rules";
import { c, f, line } from "@/lib/theme";
import { metaPage } from "@/lib/metadonnees";
import { langue } from "@/lib/langue";
import { T_ASSISTANTS } from "@/lib/textes/assistants";

/**
 * Catalogue public des assistants.
 *
 * Les noms et les descriptions viennent de la table `personas`, réglée dans la
 * console ; l'habillage vient du document « Page Assistants ». Le modèle qui
 * tourne derrière chacun n'apparaît jamais : c'est toute la raison d'être de
 * cette indirection, et la page ne doit pas la trahir.
 *
 * La liste montrée ici est complète, restrictions comprises : un assistant
 * qu'on ne peut pas encore prendre reste une raison de changer d'offre, alors
 * que le cacher n'en donne aucune. Le sélecteur du chat, lui, continue de ne
 * proposer que ce que le forfait autorise.
 */

type Assistants = {
  eyebrow: string;
  title: string;
  intro: string;
  listTitle: string;
  note: string;
  closingTitle: string;
  closingBody: string;
  closingCta: string;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = T_ASSISTANTS[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/assistants");
}

export default async function AssistantsPage() {
  const lng = await langue();
  const t = T_ASSISTANTS[lng];
  const [d, assistants] = await Promise.all([
    getDoc<Assistants>("assistants", lng),
    catalogueDesAssistants(lng),
  ]);

  // Référence du multiplicateur : l'assistant le plus sobre du catalogue, et
  // non une constante. Retirer Bunny 1 ne doit pas rendre la page fausse.
  const leplusSobre = Math.min(...assistants.map((a) => a.coefficient), 1);

  return (
    <SiteShell active="assistants">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "68px 40px 44px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <span
          style={{
            fontFamily: f.mono,
            fontSize: 14,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: c.faint,
          }}
        >
          {d.eyebrow}
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.affiche,
            fontWeight: 500,
            fontSize: 47,
            lineHeight: 1.1,
            letterSpacing: "-0.015em",
            maxWidth: "18ch",
          }}
        >
          {d.title}
        </h1>
        <p
          style={{
            margin: 0,
            color: c.muted,
            fontSize: 16.5,
            maxWidth: "58ch",
            textWrap: "pretty",
          }}
        >
          {d.intro}
        </p>
      </section>

      <section
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 60px" }}
      >
        <h2
          style={{
            margin: "0 0 20px",
            fontFamily: f.titre,
            fontWeight: 500,
            fontSize: 28,
          }}
        >
          {d.listTitle}
        </h2>

        {assistants.length === 0 ? (
          <p style={{ margin: 0, color: c.muted }}>
            {t.aucun}
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              // `auto-fit` plutôt qu'un nombre fixe de colonnes : trois
              // assistants tiennent sur une ligne, un quatrième ne laisse pas
              // d'orphelin, et la grille se replie seule sur un téléphone.
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: 18,
              // Toutes les cartes à la même hauteur : sans cela les jauges de
              // consommation ne s'alignent pas, et ne se comparent donc plus.
              gridAutoRows: "1fr",
            }}
          >
            {assistants.map((a) => (
              <article
                key={a.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  padding: "24px 24px 20px",
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 16,
                  // L'assistant par défaut se distingue par le relief, pas par
                  // une couleur de plus.
                  boxShadow: a.parDefaut ? c.ombre : "none",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: f.titre,
                      fontWeight: 500,
                      fontSize: 26,
                      lineHeight: 1.2,
                    }}
                  >
                    {a.name}
                  </h3>
                  {a.parDefaut ? (
                    <span
                      style={{
                        flex: "none",
                        padding: "4px 10px",
                        background: c.accentDeep,
                        color: c.card,
                        border: `1px solid ${c.edge}`,
                        borderRadius: 999,
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {t.parDefaut}
                    </span>
                  ) : null}
                </div>

                {/* L'accroche était perdue : la carte n'affichait que la
                    description dès qu'il y en avait une. C'est pourtant
                    l'accroche qui se lit en diagonale. */}
                {a.tagline?.trim() ? (
                  <p
                    className="pinai-assistant-accroche"
                    style={{
                      margin: 0,
                      fontFamily: f.titre,
                      fontSize: 19,
                      lineHeight: 1.35,
                      textWrap: "pretty",
                    }}
                  >
                    {a.tagline.trim()}
                  </p>
                ) : null}

                <p
                  style={{
                    margin: 0,
                    color: c.muted,
                    fontSize: 16,
                    lineHeight: 1.55,
                    textWrap: "pretty",
                  }}
                >
                  {a.description?.trim() || t.descriptionVide}
                </p>

                {a.plans.length > 0 ? (
                  <span
                    style={{
                      alignSelf: "flex-start",
                      padding: "5px 10px",
                      background: c.blush,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 999,
                      fontSize: 14,
                      textWrap: "pretty",
                    }}
                  >
                    {t.forfaits(a.plans.join(", "))}
                  </span>
                ) : null}

                {/* Collée en bas de carte : c'est ce qui permet de comparer
                    trois assistants sans lire trois paragraphes. */}
                <div
                  style={{
                    marginTop: "auto",
                    paddingTop: 16,
                    borderTop: `1px solid ${line(0.18)}`,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <span style={{ fontSize: 14, color: c.faint, flex: "none" }}>
                    {t.consommation}
                  </span>
                  <span aria-hidden style={{ display: "flex", gap: 3 }}>
                    {[1, 2, 3, 4, 5].map((cran) => (
                      <span
                        key={cran}
                        style={{
                          width: 16,
                          height: 8,
                          borderRadius: 2,
                          border: `1px solid ${c.edge}`,
                          background:
                            cran <= niveauDeConsommation(a.coefficient)
                              ? c.accentDeep
                              : "transparent",
                        }}
                      />
                    ))}
                  </span>
                  <span
                    style={{
                      marginLeft: "auto",
                      fontFamily: f.mono,
                      fontSize: 13.5,
                      color: c.muted,
                    }}
                  >
                    {multiplicateur(a.coefficient, leplusSobre)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}

        <p
          style={{
            margin: "24px 0 0",
            padding: "14px 16px",
            background: c.sand,
            border: `1px solid ${line(0.2)}`,
            borderRadius: 12,
            fontSize: 16.5,
            color: c.muted,
            maxWidth: "70ch",
            textWrap: "pretty",
          }}
        >
          {d.note}
        </p>
      </section>

      <section
        style={{
          borderTop: `1px solid ${c.edge}`,
          background: c.sand,
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "60px 40px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 40,
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2
              style={{
                margin: 0,
                fontFamily: f.affiche,
                fontWeight: 500,
                fontSize: 35,
                lineHeight: 1.15,
                maxWidth: "16ch",
              }}
            >
              {d.closingTitle}
            </h2>
            <p
              style={{
                margin: 0,
                color: c.muted,
                maxWidth: "42ch",
                textWrap: "pretty",
              }}
            >
              {d.closingBody}
            </p>
            <HLink
              href="/chat"
              style={{
                alignSelf: "flex-start",
                marginTop: 6,
                padding: "13px 24px",
                background: c.accentDeep,
                color: c.card,
                border: `1px solid ${c.edge}`,
                borderRadius: 12,
                boxShadow: c.ombre,
                fontWeight: 600,
              }}
              hover={{ background: c.accentHover, color: c.card }}
            >
              {d.closingCta}
            </HLink>
          </div>
          <div
            style={{
              border: `1px solid ${c.edge}`,
              borderRadius: 16,
              background: c.card,
              padding: 18,
            }}
          >
            <ChatIllustration ariaLabel={t.illustration} />
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
