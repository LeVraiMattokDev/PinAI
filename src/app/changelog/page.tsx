import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { ArticleCover } from "@/components/ui/illustrations";
import { getDoc } from "@/lib/cms/content";
import { c, f, line } from "@/lib/theme";
import Image from "next/image";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { metaPage } from "@/lib/metadonnees";
import { langue } from "@/lib/langue";
import { T_CHANGELOG } from "@/lib/textes/changelog";

export async function generateMetadata(): Promise<Metadata> {
  const t = T_CHANGELOG[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/changelog");
}

export const dynamic = "force-dynamic";

type Changelog = {
  title: string;
  intro: string;
  releases: {
    version: string;
    date: string;
    title: string;
    intro: string;
    media: string;
    image?: string;
    /** « ÉTIQUETTE : texte ». Sans étiquette reconnue, la ligne passe en AMÉLIORÉ. */
    items: string[];
    /** Préparée mais pas encore annoncée : elle ne sort pas d'ici. */
    brouillon?: boolean;
  }[];
};

/** Sépare « NOUVEAU : texte » en étiquette et texte. */
function splitItem(raw: string): { kind: Kind; text: string } {
  const at = raw.indexOf(":");
  if (at > 0) {
    const brut = raw.slice(0, at).trim().toUpperCase();
    const kind = ALIAS[brut] ?? brut;
    if (kind in KINDS) return { kind: kind as Kind, text: raw.slice(at + 1).trim() };
  }
  return { kind: "AMÉLIORÉ", text: raw.trim() };
}

type Kind = "NOUVEAU" | "AMÉLIORÉ" | "CORRIGÉ";

// Les notes anglaises s'écrivent avec leurs propres étiquettes ; elles
// prennent la couleur de leur équivalent français.
const ALIAS: Record<string, Kind> = { NEW: "NOUVEAU", IMPROVED: "AMÉLIORÉ", FIXED: "CORRIGÉ" };

const KINDS: Record<Kind, { bg: string; fg: string }> = {
  NOUVEAU: { bg: c.accent, fg: c.card },
  AMÉLIORÉ: { bg: c.blush, fg: c.ink },
  CORRIGÉ: { bg: c.clay, fg: c.ink },
};

/**
 * Les anciennes illustrations vivaient dans `public/televerse`. Elles ne
 * peuvent pas être reconstituées lorsqu'un serveur a été réinstallé : plutôt
 * que de laisser une grande image cassée, on montre alors le dessin de repli.
 * Les nouveaux envois passent par `/media/<empreinte>` et ne suivent pas ce
 * chemin.
 */
function illustrationDisponible(image: string | undefined) {
  if (!image?.startsWith("/televerse/")) return Boolean(image);
  const nom = image.slice("/televerse/".length);
  if (!/^[a-f0-9]{16}\.(png|jpe?g|webp|gif|avif|svg)$/i.test(nom)) return false;
  return existsSync(join(process.cwd(), "public", "televerse", nom));
}

export default async function ChangelogPage() {
  const lng = await langue();
  const t = T_CHANGELOG[lng];
  const doc = await getDoc<Changelog>("changelog", lng);
  // Le brouillon sert à rédiger les notes d'une version avant sa sortie : il
  // est écarté ici, une fois, plutôt qu'à chaque endroit qui lit la liste.
  const d = { ...doc, releases: doc.releases.filter((r) => !r.brouillon) };
  const slug = (version: string) =>
    version.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const index = d.releases.map((r) => ({
    id: slug(r.version),
    label: `${r.version} · ${r.date.slice(0, r.date.lastIndexOf(" "))}`,
  }));

  return (
    <SiteShell active="changelog">
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "64px 40px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 14, color: c.faint }}>
          {t.surtitre}
        </span>
        <h1
          style={{
            margin: 0,
            fontFamily: f.affiche,
            fontWeight: 500,
            fontSize: 55,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          {d.title}
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "54ch",
            fontSize: 20,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          {d.intro}
        </p>
      </section>

      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "0 40px 80px",
          display: "grid",
          gridTemplateColumns: "170px 1fr",
          gap: 40,
          alignItems: "start",
        }}
      >
        <div
          className="r-colle"
          style={{
            position: "sticky",
            top: 100,
            display: "flex",
            flexDirection: "column",
            gap: 9,
          }}
        >
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: c.faint,
            }}
          >
            {t.versions}
          </span>
          {index.map((i) => (
            <a
              key={i.id}
              href={`#${i.id}`}
              style={{
                fontFamily: f.mono,
                fontSize: 14.5,
                color: c.muted,
                padding: "4px 0",
                borderTop: `1px solid ${line(0.18)}`,
              }}
            >
              {i.label}
            </a>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 34,
            minWidth: 0,
          }}
        >
          {d.releases.map((r) => (
            <div
              key={r.version}
              id={slug(r.version)}
              style={{
                scrollMarginTop: 90,
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: "28px 30px",
                background: c.card,
                border: `1px solid ${c.edge}`,
                borderRadius: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 17,
                    fontWeight: 500,
                    padding: "4px 11px",
                    background: c.blush,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 8,
                  }}
                >
                  {r.version}
                </span>
                <span style={{ fontSize: 16, color: c.faint }}>{r.date}</span>
              </div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: f.affiche,
                  fontWeight: 500,
                  fontSize: 30,
                  lineHeight: 1.2,
                }}
              >
                {r.title}
              </h2>
              <p
                style={{
                  margin: 0,
                  color: c.muted,
                  maxWidth: "62ch",
                  textWrap: "pretty",
                }}
              >
                {r.intro}
              </p>
              {r.image || r.media ? (
                <div
                  style={{
                    border: `1px solid ${c.edge}`,
                    borderRadius: 12,
                    overflow: "hidden",
                    lineHeight: 0,
                  }}
                >
                  {/* Une vraie image si la console en a reçu une ; sinon le
                      dessin de repli, pour que la mise en page tienne. */}
                  {illustrationDisponible(r.image) ? (
                    <Image
                      src={r.image!}
                      alt={r.media || t.illustration(r.version)}
                      width={1200}
                      height={640}
                      sizes="(max-width: 900px) 100vw, 760px"
                      style={{ width: "100%", height: "auto", display: "block" }}
                    />
                  ) : (
                    <ArticleCover seed={r.version} ariaLabel={r.media} />
                  )}
                </div>
              ) : null}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  paddingTop: 6,
                  borderTop: `1px solid ${line(0.2)}`,
                }}
              >
                {r.items.map(splitItem).map(({ kind, text }) => (
                  <div
                    key={text}
                    style={{
                      display: "flex",
                      gap: 11,
                      alignItems: "flex-start",
                      fontSize: 17,
                    }}
                  >
                    <span
                      style={{
                        flex: "none",
                        marginTop: 3,
                        fontFamily: f.mono,
                        fontSize: 12,
                        fontWeight: 600,
                        padding: "2px 8px",
                        border: `1px solid ${c.edge}`,
                        borderRadius: 99,
                        background: KINDS[kind].bg,
                        color: KINDS[kind].fg,
                      }}
                    >
                      {t.etiquettes[kind]}
                    </span>
                    <span style={{ textWrap: "pretty" }}>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
