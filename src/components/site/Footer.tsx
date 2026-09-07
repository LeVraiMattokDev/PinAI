import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { getDoc } from "@/lib/cms/content";
import { prisma } from "@/lib/prisma";
import { SERVICE_STATES, overallLabel, overallState } from "@/lib/status";
import { c, f, line } from "@/lib/theme";

const COLUMNS = [
  {
    title: "Produit",
    links: [
      { label: "Fonctionnalités", href: "/produit" },
      { label: "Documentation", href: "/documentation" },
      { label: "Assistants", href: "/assistants" },
      { label: "Tarifs", href: "/tarifs" },
      { label: "Mises à jour", href: "/changelog" },
      { label: "Ouvrir l'app", href: "/chat" },
    ],
  },
  {
    title: "Ressources",
    links: [
      { label: "Blog", href: "/blog" },
      { label: "Flux RSS", href: "/blog/rss.xml" },
      { label: "Statut des services", href: "/statut" },
      {
        label: "Discord",
        href: "https://discord.gg/kYfsfvm5tn",
        external: true,
      },
      { label: "Contact", href: "/contact" },
      { label: "Se connecter", href: "/connexion" },
    ],
  },
  {
    title: "Légal",
    links: [
      { label: "Confidentialité", href: "/legal?doc=privacy" },
      { label: "Conditions d'utilisation", href: "/legal?doc=terms" },
      { label: "Mentions légales", href: "/legal?doc=imprint" },
      { label: "Sous-traitants", href: "/legal?doc=subprocessors" },
    ],
  },
];

export async function Footer() {
  // La pastille suit l'état réel des services, réglé depuis la console.
  //
  // La version n'est plus saisie : c'est celle de la dernière livraison de la
  // page « Mises à jour ». Une seule source, donc rien à tenir à jour deux
  // fois — et un pied de page qui ne peut plus annoncer une version que le
  // journal contredit.
  const [services, site, journal] = await Promise.all([
    prisma.service.findMany({ select: { state: true } }),
    getDoc<{ footerTagline: string; copyright: string }>("site"),
    getDoc<{ releases: { version?: string }[] }>("changelog"),
  ]);
  const overall = overallState(services.map((s) => s.state));
  const version = journal.releases?.[0]?.version?.trim() ?? "";

  return (
    <footer
      style={{
        borderTop: `2px solid ${c.ink}`,
        background: c.sand,
        fontFamily: f.sans,
        color: c.ink,
      }}
    >
      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "52px 40px 24px",
          display: "grid",
          gridTemplateColumns: "1.4fr 1fr 1fr 1fr",
          gap: 36,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Link
            href="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              color: c.ink,
            }}
          >
            <LogoMark size={30} bouncing={false} />
            <span style={{ fontFamily: f.serif, fontSize: 19 }}>PinAI</span>
          </Link>
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: c.muted,
              maxWidth: "30ch",
            }}
          >
            {site.footerTagline}
          </p>
          <Link
            href="/statut"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: 13,
              fontFamily: f.mono,
              padding: "5px 10px",
              background: c.card,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 99,
              width: "fit-content",
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: SERVICE_STATES[overall].dot,
                display: "block",
              }}
            />
            {overallLabel(overall)}
          </Link>
        </div>

        {COLUMNS.map((col) => (
          <div
            key={col.title}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: c.faint,
              }}
            >
              {col.title}
            </span>
            {col.links.map((l) =>
              "external" in l && l.external ? (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 14.5, color: c.muted }}
                >
                  {l.label}
                </a>
              ) : (
                <Link
                  key={l.label}
                  href={l.href}
                  style={{ fontSize: 14.5, color: c.muted }}
                >
                  {l.label}
                </Link>
              )
            )}
          </div>
        ))}
      </div>

      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "18px 40px 32px",
          borderTop: `1.5px solid ${line(0.2)}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 20,
          flexWrap: "wrap",
          fontSize: 13.5,
          color: c.faint,
        }}
      >
        <span>{site.copyright}</span>
        {version ? (
          <span style={{ fontFamily: f.mono }}>{version}</span>
        ) : null}
      </div>
    </footer>
  );
}
