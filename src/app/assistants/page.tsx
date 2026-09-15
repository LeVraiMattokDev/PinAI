import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { HLink } from "@/components/ui/interactive";
import { ChatIllustration } from "@/components/ui/illustrations";
import { getDoc } from "@/lib/cms/content";
import { catalogueDesAssistants } from "@/lib/personas";
import { c, f, line } from "@/lib/theme";
import { metaPage } from "@/lib/metadonnees";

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

export const metadata: Metadata = metaPage(
  "Assistants",
  "Les assistants proposés dans PinAI : ce que chacun fait, et comment le choisir.",
  "/assistants",
);

export default async function AssistantsPage() {
  const [d, assistants] = await Promise.all([
    getDoc<Assistants>("assistants"),
    catalogueDesAssistants(),
  ]);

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
            fontFamily: f.serif,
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
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 28,
          }}
        >
          {d.listTitle}
        </h2>

        {assistants.length === 0 ? (
          <p style={{ margin: 0, color: c.muted }}>
            Aucun assistant public pour l&apos;instant.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2,1fr)",
              gap: 18,
              alignItems: "start",
            }}
          >
            {assistants.map((a) => (
              <div
                key={a.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: "24px 24px 26px",
                  background: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 16,
                }}
              >
                <span
                  style={{
                    fontFamily: f.serif,
                    fontSize: 26,
                    lineHeight: 1.2,
                  }}
                >
                  {a.name}
                </span>
                <p
                  style={{
                    margin: 0,
                    color: c.muted,
                    fontSize: 17,
                    textWrap: "pretty",
                  }}
                >
                  {a.description?.trim() ||
                    a.tagline?.trim() ||
                    "Assistant de conversation."}
                </p>
                {a.plans.length > 0 ? (
                  <span
                    style={{
                      alignSelf: "flex-start",
                      marginTop: 2,
                      padding: "5px 10px",
                      background: c.blush,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 999,
                      fontSize: 14.5,
                      textWrap: "pretty",
                    }}
                  >
                    Uniquement pour les forfaits : {a.plans.join(", ")}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}

        <p
          style={{
            margin: "24px 0 0",
            padding: "14px 16px",
            background: c.sand,
            border: `1.5px solid ${line(0.2)}`,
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
          borderTop: `2px solid ${c.ink}`,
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
                fontFamily: f.serif,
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
                border: `2px solid ${c.ink}`,
                borderRadius: 12,
                boxShadow: `4px 4px 0 ${c.ink}`,
                fontWeight: 600,
              }}
              hover={{ background: c.accentHover, color: c.card }}
            >
              {d.closingCta}
            </HLink>
          </div>
          <div
            style={{
              border: `2px solid ${c.ink}`,
              borderRadius: 16,
              background: c.card,
              padding: 18,
            }}
          >
            <ChatIllustration ariaLabel="Le sélecteur d'assistant dans la conversation" />
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
