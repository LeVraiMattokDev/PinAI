import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { BoutonCookies } from "@/components/site/Mesure";
import { DiscordLogo } from "@/components/ui/DiscordLogo";
import { getDoc } from "@/lib/cms/content";
import { ChoixLangue } from "@/components/site/ChoixLangue";
import { langue } from "@/lib/langue";
import { T_SITE } from "@/lib/textes/site";
import { prisma } from "@/lib/prisma";
import { SERVICE_STATES, overallState } from "@/lib/status";
import { c, f, line } from "@/lib/theme";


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
          fontSize: 12.5,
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
          style={{ width: "fit-content", fontSize: 16, color: c.muted }}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

/** Pied de page : la communauté devient un appel à l'action, pas un lien noyé parmi les ressources. */
export async function Footer() {
  const lg = await langue();
  const t = T_SITE[lg].pied;
  const [services, site, journal] = await Promise.all([
    prisma.service.findMany({ select: { state: true } }),
    getDoc<{ footerTagline: string; copyright: string }>("site", lg),
    getDoc<{ releases: { version?: string }[] }>("changelog", lg),
  ]);
  const overall = overallState(services.map((service) => service.state));
  const version = journal.releases?.[0]?.version?.trim() ?? "";

  return (
    <footer
      style={{
        borderTop: `1px solid ${c.edge}`,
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
            <span style={{ fontFamily: f.titre, fontSize: 24 }}>PinAI</span>
          </Link>
          <p
            style={{
              margin: 0,
              maxWidth: "30ch",
              fontSize: 16.5,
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
              border: `1px solid ${line(0.35)}`,
              borderRadius: 99,
              fontSize: 14,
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
            {t.etats[overall] ?? t.etats.OK}
          </Link>
        </div>

        <FooterColumn title={t.produit} links={t.liensProduit} />
        <FooterColumn title={t.ressources} links={t.liensRessources} />

        <aside
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            padding: "18px",
            background: "#5865F2",
            color: "#FFFFFF",
            border: "1px solid #404EED",
            borderRadius: 15,
            boxShadow: c.ombre,
          }}
        >
          <span
            style={{
              fontFamily: f.mono,
              fontSize: 12.5,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.74)",
            }}
          >
            {t.communaute}
          </span>
          <h2
            style={{
              margin: 0,
              fontFamily: f.titre,
              fontWeight: 500,
              fontSize: 26,
              lineHeight: 1.08,
            }}
          >
            {t.communauteTitre}
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: 15,
              lineHeight: 1.5,
              color: "rgba(255,255,255,0.76)",
            }}
          >
            {t.communauteTexte}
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
              border: "1px solid #FFFFFF",
              borderRadius: 9,
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><DiscordLogo size={18} /> {t.rejoindre}</span> <span aria-hidden>↗</span>
          </a>
        </aside>
      </div>

      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "17px 40px 27px",
          borderTop: `1px solid ${line(0.2)}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
          fontSize: 14,
          color: c.faint,
        }}
      >
        <span>{site.copyright}</span>
        <nav
          aria-label={t.legal}
          style={{ display: "flex", flexWrap: "wrap", gap: "5px 14px" }}
        >
          {t.liensLegaux.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
          {/* Parmi les liens légaux, là où on le cherche : de quoi revenir sur
              son choix de mesure d'audience aussi facilement qu'on l'a fait. */}
          <BoutonCookies />
        </nav>
        <ChoixLangue />
        {version ? <span style={{ fontFamily: f.mono }}>{version}</span> : null}
      </div>
    </footer>
  );
}
