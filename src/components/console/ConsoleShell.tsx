import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { c, f, line } from "@/lib/theme";

/**
 * L'enveloppe de la console développeur.
 *
 * Délibérément séparée de `SiteShell` et de l'application : ce n'est ni la
 * vitrine ni le chat, et mélanger les trois barres de navigation ferait de
 * chaque page un compromis. Même identité visuelle, autre lieu — c'est le
 * découpage qu'ont Anthropic et OpenAI, pour la même raison.
 */

export type OngletConsole = "apercu" | "credits" | "utilisation" | "modeles" | "cles" | "documentation";

const ONGLETS: { cle: OngletConsole; libelle: string; href: string }[] = [
  { cle: "apercu", libelle: "Vue d'ensemble", href: "/console" },
  { cle: "credits", libelle: "Crédits", href: "/console/credits" },
  { cle: "utilisation", libelle: "Utilisation", href: "/console/utilisation" },
  { cle: "modeles", libelle: "Modèles", href: "/console/modeles" },
  { cle: "cles", libelle: "Clés API", href: "/console/cles" },
  { cle: "documentation", libelle: "Documentation", href: "/console/documentation" },
];

export function ConsoleShell({
  active,
  titre,
  sous,
  children,
}: {
  active: OngletConsole;
  titre: string;
  sous?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ minHeight: "100dvh", background: c.paper, color: c.ink, fontFamily: f.sans }}>
      <header style={{ borderBottom: `1px solid ${c.edge}`, background: c.card }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "14px 32px",
            display: "flex",
            alignItems: "center",
            gap: 14,
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/console"
            style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: c.ink }}
          >
            <LogoMark size={30} />
            <span style={{ fontFamily: f.titre, fontSize: 21, fontWeight: 500 }}>PinAI</span>
            <span
              style={{
                fontFamily: f.mono,
                fontSize: 11,
                letterSpacing: "0.09em",
                textTransform: "uppercase",
                color: c.faint,
              }}
            >
              Console
            </span>
          </Link>
          <nav style={{ marginLeft: "auto", display: "flex", gap: 4, flexWrap: "wrap" }}>
            {ONGLETS.map((o) => (
              <Link
                key={o.cle}
                href={o.href}
                style={{
                  padding: "7px 13px",
                  borderRadius: 9,
                  fontSize: 14.5,
                  textDecoration: "none",
                  color: c.ink,
                  fontWeight: o.cle === active ? 600 : 400,
                  background: o.cle === active ? c.blush : "transparent",
                  border: `1.5px solid ${o.cle === active ? c.ink : "transparent"}`,
                }}
              >
                {o.libelle}
              </Link>
            ))}
          </nav>
          {/* Le retour est explicite : une console qui n'a pas de sortie donne
              l'impression d'avoir quitté le produit. */}
          <Link
            href="/chat"
            style={{
              padding: "7px 13px",
              border: `1px solid ${line(0.35)}`,
              borderRadius: 9,
              fontSize: 14,
              textDecoration: "none",
              color: c.muted,
            }}
          >
            ← L&apos;application
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "40px 32px 80px" }}>
        <h1 style={{ margin: 0, fontFamily: f.titre, fontWeight: 500, fontSize: 38, lineHeight: 1.15 }}>
          {titre}
        </h1>
        {sous ? (
          <p style={{ margin: "8px 0 0", color: c.muted, fontSize: 16.5, maxWidth: "62ch", textWrap: "pretty" }}>
            {sous}
          </p>
        ) : null}
        <div style={{ marginTop: 30 }}>{children}</div>
      </main>
    </div>
  );
}

/** Carte de chiffre, reprise par plusieurs pages de la console. */
export function Carte({
  label,
  valeur,
  note,
}: {
  label: string;
  valeur: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <div
      style={{
        padding: "18px 20px",
        background: c.card,
        border: `1px solid ${c.edge}`,
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <span style={{ fontSize: 14, color: c.faint }}>{label}</span>
      <strong style={{ fontFamily: f.titre, fontSize: 30, fontWeight: 500 }}>{valeur}</strong>
      {note ? <span style={{ fontSize: 13.5, color: c.muted }}>{note}</span> : null}
    </div>
  );
}
