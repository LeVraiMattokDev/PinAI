import type { Metadata } from "next";
import Image from "next/image";
import { IMAGE_APERCU, OG_COMMUN } from "@/lib/metadonnees";
import Link from "next/link";
import { ComposeurAccueil } from "@/components/site/ComposeurAccueil";
import { DemoPinBot, TitreDemo } from "@/components/site/DemoPinBot";
import { SiteShell } from "@/components/site/SiteShell";
import {
  Etincelles,
  GrilleDePoints,
  Halo,
  Inclinaison,
  MotTournant,
  Reflet,
  TexteBrillant,
  TexteAuDefilement,
  TexteDechiffre,
  TexteFlou,
} from "@/components/ui/effets";
import { Apparait } from "@/components/ui/anim";
import { HLink } from "@/components/ui/interactive";
import { getDoc } from "@/lib/cms/content";
import { auth } from "@/lib/auth";
import { langue } from "@/lib/langue";
import { T_SITE } from "@/lib/textes/site";
import { Mascotte } from "@/components/ui/Mascotte";
import { c, f } from "@/lib/theme";

export const dynamic = "force-dynamic";

/** L'accueil est la seule page qui se déclare à l'adresse racine. */
export async function generateMetadata(): Promise<Metadata> {
  const site = await getDoc<{ metaTitle: string; metaDescription: string }>("site", await langue());
  return {
    alternates: { canonical: "/", types: { "application/rss+xml": "/blog/rss.xml" } },
    openGraph: {
      ...OG_COMMUN,
      type: "website",
      title: site.metaTitle,
      description: site.metaDescription,
      url: "/",
      images: [IMAGE_APERCU],
    },
  };
}

type Landing = {
  badge: string;
  title: string;
  subtitle: string;
  rotatingWords: string[];
  promptExamples: string[];
  suggestions: string[];
  note: string;
  previewEyebrow: string;
  captionLabel: string;
  previewTitle: string;
  featuresEyebrow: string;
  featuresTitle: string;
  features: { n: string; title: string; body: string }[];
  featuresLink: string;
  memoryEyebrow: string;
  memoryTitle: string;
  memoryNotes: string[];
  memoryFoot: string;
  faqTitle: string;
  faq: { q: string; a: string }[];
  closingTitle: string;
  closingBody: string;
  closingCta: string;
};

/** Le marqueur que le sous-titre du CMS remplace par le mot qui tourne. */
const MOT = "{mot}";

const surtitre = {
  fontSize: 14,
  color: c.faint,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
} as const;

const titreSection = {
  margin: 0,
  fontFamily: f.affiche,
  fontSize: 44,
  fontWeight: 500,
  letterSpacing: "-0.015em",
  lineHeight: 1.1,
  textWrap: "balance",
} as const;

const section = {
  position: "relative",
  padding: "100px 48px",
  borderTop: `1px solid ${c.edge}`,
} as const;

const largeur = { maxWidth: 1200, margin: "0 auto" } as const;

export default async function LandingPage() {
  const lg = await langue();
  const t = T_SITE[lg].accueil;
  const [d, session] = await Promise.all([getDoc<Landing>("landing", lg), auth()]);

  /**
   * Un visiteur déjà connecté se voyait proposer « Créer un compte » dans le
   * héros et en bas de page, alors que l'en-tête affichait « Ouvrir l'app » et
   * son nom. On aligne l'appel final sur la barre de navigation.
   */
  const connecte = Boolean(session?.user?.id);
  const cta = connecte
    ? { href: "/chat", libelle: t.ouvrirApp }
    : { href: "/connexion?mode=signup", libelle: d.closingCta };

  // Un sous-titre enregistré avant l'arrivée du mot tournant n'a pas de
  // marqueur : il s'affiche alors tel quel, sans trou.
  const [avant, apres] = d.subtitle.includes(MOT)
    ? d.subtitle.split(MOT, 2)
    : [d.subtitle, null];

  return (
    <SiteShell active="">
      <div data-spark style={{ position: "relative" }}>
        <Etincelles couleur={c.ink} />

        <section
          data-bg
          style={{
            position: "relative",
            isolation: "isolate",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "120px 48px 110px",
            gap: 28,
            textAlign: "center",
          }}
        >
          <GrilleDePoints point="#262624" actif="#ECEBE8" />
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              border: `1px solid ${c.edge}`,
              borderRadius: 999,
              padding: "7px 14px",
            }}
          >
            {/* Le seul point de couleur de la page : il désigne l'origine. */}
            <span
              aria-hidden
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: c.signature,
              }}
            />
            <TexteBrillant texte={d.badge} base="#B5B3AE" />
          </span>
          <h1
            style={{
              margin: 0,
              fontFamily: f.affiche,
              fontSize: 68,
              fontWeight: 500,
              letterSpacing: "-0.02em",
              lineHeight: 1.05,
              maxWidth: 980,
              textWrap: "balance",
            }}
          >
            <TexteFlou texte={d.title} />
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 20,
              lineHeight: 1.5,
              color: c.muted,
              maxWidth: 700,
              textWrap: "pretty",
            }}
          >
            {avant}
            {apres !== null ? (
              <>
                <MotTournant mots={d.rotatingWords} couleur={c.ink} />
                {apres}
              </>
            ) : null}
          </p>
          <ComposeurAccueil
            exemples={d.promptExamples}
            suggestions={d.suggestions}
            note={d.note}
            connecte={connecte}
          />
        </section>

        <section id="produit" style={section}>
          <Apparait decalage={28} style={{ ...largeur, display: "flex", flexDirection: "column", gap: 48 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: 24,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <span style={surtitre}>
                  <TexteDechiffre texte={d.previewEyebrow} />
                </span>
                <h2 style={titreSection}>{d.previewTitle}</h2>
              </div>
              <Link href="/produit" style={{ fontSize: 15, color: "#B5B3AE" }}>
                {d.featuresLink}
              </Link>
            </div>
            <div
              data-spot
              style={{
                position: "relative",
                background: "#1A1A19",
                border: `1px solid ${c.edge}`,
                borderRadius: 18,
                padding: 14,
                overflow: "hidden",
              }}
            >
              <Halo />
              {/* Capture de l'écran de conversation, refaite par `npm run apercu`
                  depuis /apercu : c'est la vraie interface, pas une maquette. */}
              <Image
                src="/apercu-chat.png"
                alt={d.captionLabel}
                width={2800}
                height={1760}
                priority
                sizes="(max-width: 1250px) 100vw, 1200px"
                style={{
                  position: "relative",
                  display: "block",
                  width: "100%",
                  height: "auto",
                  borderRadius: 10,
                }}
              />
            </div>
          </Apparait>
        </section>

        {/* PinBot, montré au travail plutôt que décrit : c'est ce que les
            autres assistants ne proposent pas en Suisse. */}
        <section id="pinbot" style={section}>
          <Apparait decalage={28} style={{ ...largeur, display: "flex", flexDirection: "column", gap: 40 }}>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 620 }}>
                <span style={surtitre}>{t.pinbotSurtitre}</span>
                <TitreDemo style={titreSection} />
                <p style={{ margin: 0, color: c.muted, fontSize: 17.5, textWrap: "pretty" }}>
                  {t.pinbotTexte}
                </p>
              </div>
              <HLink
                href={connecte ? "/pinbot" : "/connexion?mode=signup&next=/pinbot"}
                style={{ padding: "11px 20px", border: `1px solid ${c.edge}`, borderRadius: 999, fontSize: 15, fontWeight: 600 }}
                hover={{ background: c.blush }}
              >
                {t.pinbotEssayer}
              </HLink>
            </div>
            <DemoPinBot />
          </Apparait>
        </section>

        <section style={section}>
          <Apparait
            decalage={28}
            style={{
              ...largeur,
              display: "grid",
              gridTemplateColumns: "420px 1fr",
              gap: 80,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <span style={surtitre}>
                <TexteDechiffre texte={d.featuresEyebrow} />
              </span>
              <h2 style={titreSection}>{d.featuresTitle}</h2>
            </div>
            {/* Filets d'un pixel obtenus par l'écart de la grille sur un fond
                de la couleur du filet : aucune cellule ne double sa bordure. */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 1,
                background: c.edge,
                border: `1px solid ${c.edge}`,
                borderRadius: 18,
                overflow: "hidden",
                alignSelf: "start",
              }}
            >
              {d.features.map((feat, i) => (
                <div
                  key={i}
                  data-spot
                  style={{
                    position: "relative",
                    background: c.paper,
                    padding: 32,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    // Un nombre impair d'arguments laisserait une case vide :
                    // le premier prend alors toute la largeur.
                    gridColumn: d.features.length % 2 === 1 && i === 0 ? "span 2" : undefined,
                  }}
                >
                  <Halo />
                  <span style={{ fontFamily: f.mono, fontSize: 13, color: "#7D7B76" }}>{feat.n}</span>
                  <h3 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>{feat.title}</h3>
                  <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: c.muted }}>
                    {feat.body}
                  </p>
                </div>
              ))}
            </div>
          </Apparait>
        </section>

        {/*
          La maquette place ici des témoignages. PinAI n'en a pas qu'on puisse
          publier, et des citations inventées n'ont pas leur place sur un site
          qui demande qu'on lui confie ses données : la section montre à la
          place ce que la mémoire retient, note par note.
        */}
        <section style={section}>
          <Apparait decalage={28} style={{ ...largeur, display: "flex", flexDirection: "column", gap: 48 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                alignItems: "center",
                textAlign: "center",
              }}
            >
              <span style={surtitre}>
                <TexteDechiffre texte={d.memoryEyebrow} />
              </span>
              <h2 style={titreSection}>{d.memoryTitle}</h2>
            </div>
            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: "none",
                display: "grid",
                gridTemplateColumns: `repeat(${d.memoryNotes.length === 4 ? 2 : 3}, minmax(0, 1fr))`,
                gap: 20,
              }}
            >
              {d.memoryNotes.map((note, i) => (
                <li
                  key={i}
                  data-spot
                  data-tilt
                  style={{
                    position: "relative",
                    background: "#1A1A19",
                    border: `1px solid ${c.edge}`,
                    borderRadius: 18,
                    padding: 30,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 28,
                  }}
                >
                  <Halo />
                  <Inclinaison />
                  <p style={{ margin: 0, fontSize: 17, lineHeight: 1.55, color: "#DDDBD6", textWrap: "pretty" }}>
                    {note}
                  </p>
                  <span
                    aria-hidden
                    style={{
                      fontFamily: f.mono,
                      fontSize: 13,
                      color: c.faint,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {t.noteActions}
                  </span>
                </li>
              ))}
            </ul>
            <p style={{ margin: 0, textAlign: "center", fontSize: 16, color: c.muted }}>
              {d.memoryFoot}
            </p>
          </Apparait>
        </section>

        {d.faq.length > 0 ? (
          <section style={section}>
            <Apparait
              decalage={28}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 40 }}
            >
              <h2 style={titreSection}>{d.faqTitle}</h2>
              {/* `<details>` plutôt qu'un état React : l'accordéon s'ouvre au
                  clavier, se lit sans JavaScript, et Chrome cherche dedans
                  avec Ctrl+F. */}
              <div style={{ width: "100%", maxWidth: 820, borderTop: `1px solid ${c.edge}` }}>
                {d.faq.map((item, i) => (
                  <details key={i} className="faq" style={{ borderBottom: `1px solid ${c.edge}` }}>
                    <summary
                      style={{
                        padding: "24px 4px",
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 20,
                        fontSize: 18,
                        fontWeight: 500,
                      }}
                    >
                      {item.q}
                      <span aria-hidden className="faq-signe" style={{ fontSize: 22, color: c.faint, width: 20, textAlign: "center" }} />
                    </summary>
                    <p
                      style={{
                        margin: 0,
                        padding: "0 4px 24px",
                        fontSize: 16,
                        lineHeight: 1.6,
                        color: c.muted,
                        maxWidth: 700,
                      }}
                    >
                      {item.a}
                    </p>
                  </details>
                ))}
              </div>
            </Apparait>
          </section>
        ) : null}

        <section style={section}>
          <div
            style={{
              ...largeur,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 18,
              textAlign: "center",
            }}
          >
            {/* Le lapin du logo attend la première question : la seule
                apparition de la mascotte sur l'accueil, là où on invite. */}
            <Mascotte pose="attend" taille={112} />
            <h2 style={{ ...titreSection, maxWidth: "18ch" }}>
              <TexteAuDefilement texte={d.closingTitle} />
            </h2>
            <p style={{ margin: 0, color: c.muted, maxWidth: "50ch" }}>{d.closingBody}</p>
            <HLink
              href={cta.href}
              data-glare
              style={{
                position: "relative",
                overflow: "hidden",
                marginTop: 8,
                padding: "13px 24px",
                background: c.signature,
                color: c.card,
                boxShadow: `0 10px 40px ${c.signatureHalo}`,
                borderRadius: 999,
                fontSize: 16,
                fontWeight: 600,
              }}
              hover={{ background: c.accentHover, color: c.card }}
            >
              {cta.libelle}
              <Reflet />
            </HLink>
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
