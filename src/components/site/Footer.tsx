import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { BoutonCookies } from "@/components/site/Mesure";
import { DiscordLogo } from "@/components/ui/DiscordLogo";
import { getDoc } from "@/lib/cms/content";
import { prisma } from "@/lib/prisma";
import { SERVICE_STATES, overallLabel, overallState } from "@/lib/status";
import { c, f, line } from "@/lib/theme";

const PRODUCT_LINKS = [
  { label: "Produit", href: "/produit" },
  { label: "Documentation", href: "/documentation" },
  { label: "Assistants", href: "/assistants" },
  { label: "Teams", href: "/teams" },
  { label: "Tarifs", href: "/tarifs" },
  { label: "Mises à jour", href: "/changelog" },
];

const RESOURCE_LINKS = [
  { label: "Blog", href: "/blog" },
  { label: "API développeurs", href: "/developpeurs" },
  { label: "Statut des services", href: "/statut" },
  { label: "Contact", href: "/contact" },
  { label: "Se connecter", href: "/connexion" },
];

const LEGAL_LINKS = [
  { label: "Confidentialité", href: "/legal?doc=privacy" },
  { label: "Conditions", href: "/legal?doc=terms" },
  { label: "Mentions légales", href: "/legal?doc=imprint" },
  { label: "Sous-traitants", href: "/legal?doc=subprocessors" },
];

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <nav
      aria-label={title}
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
        {title}
      </span>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          style={{ width: "fit-content", fontSize: 14, color: c.muted }}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

/** Pied de page : la communauté devient un appel à l'action, pas un lien noyé parmi les ressources. */
export async function Footer() {
  const [services, site, journal] = await Promise.all([
    prisma.service.findMany({ select: { state: true } }),
    getDoc<{ footerTagline: string; copyright: string }>("site"),
    getDoc<{ releases: { version?: string }[] }>("changelog"),
  ]);
  const overall = overallState(services.map((service) => service.state));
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
          padding: "56px 40px 42px",
          display: "grid",
          gridTemplateColumns: "1.15fr 0.58fr 0.58fr 0.9fr",
          gap: 36,
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Link
            href="/"
            className="pinai-mark"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              width: "fit-content",
              color: c.ink,
            }}
          >
            <LogoMark size={32} bouncing={false} />
            <span style={{ fontFamily: f.serif, fontSize: 22 }}>PinAI</span>
          </Link>
          <p
            style={{
              margin: 0,
              maxWidth: "30ch",
              fontSize: 14.5,
              color: c.muted,
              textWrap: "pretty",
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
              width: "fit-content",
              padding: "6px 10px",
              background: c.card,
              border: `1.5px solid ${line(0.35)}`,
              borderRadius: 99,
              fontSize: 12.5,
              fontFamily: f.mono,
            }}
          >
            <span
              aria-hidden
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

        <FooterColumn title="Produit" links={PRODUCT_LINKS} />
        <FooterColumn title="Ressources" links={RESOURCE_LINKS} />

        <aside
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            padding: "18px",
            background: "#5865F2",
            color: c.card,
            border: "2px solid #404EED",
            borderRadius: 15,
            boxShadow: `4px 4px 0 ${c.accent}`,
          }}
        >
          <span
            style={{
              fontFamily: f.mono,
              fontSize: 11,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.74)",
            }}
          >
            Communauté
          </span>
          <h2
            style={{
              margin: 0,
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 24,
              lineHeight: 1.08,
            }}
          >
            Construisons PinAI ensemble.
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: 13.5,
              lineHeight: 1.5,
              color: "rgba(255,255,255,0.76)",
            }}
          >
            Questions, idées ou retours : retrouvez la communauté sur Discord.
          </p>
          <a
            href="https://discord.gg/kYfsfvm5tn"
            target="_blank"
            rel="noreferrer"
            className="discord-footer-cta"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginTop: 2,
              padding: "9px 11px",
              background: "#fff",
              color: "#404EED",
              border: `1.5px solid ${c.card}`,
              borderRadius: 9,
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><DiscordLogo size={18} /> Rejoindre Discord</span> <span aria-hidden>↗</span>
          </a>
        </aside>
      </div>

      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "17px 40px 27px",
          borderTop: `1.5px solid ${line(0.2)}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
          fontSize: 12.5,
          color: c.faint,
        }}
      >
        <span>{site.copyright}</span>
        <nav
          aria-label="Informations légales"
          style={{ display: "flex", flexWrap: "wrap", gap: "5px 14px" }}
        >
          {LEGAL_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
          {/* Parmi les liens légaux, là où on le cherche : de quoi revenir sur
              son choix de mesure d'audience aussi facilement qu'on l'a fait. */}
          <BoutonCookies />
        </nav>
        {version ? <span style={{ fontFamily: f.mono }}>{version}</span> : null}
      </div>
    </footer>
  );
}
