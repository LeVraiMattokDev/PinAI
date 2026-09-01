import Link from "next/link";
import { HLink } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { c, f } from "@/lib/theme";

const LINKS = [
  { key: "produit", label: "Produit", href: "/produit" },
  { key: "tarifs", label: "Tarifs", href: "/tarifs" },
  { key: "blog", label: "Blog", href: "/blog" },
  { key: "changelog", label: "Mises à jour", href: "/changelog" },
  { key: "app", label: "L'app", href: "/chat" },
] as const;

export type NavKey = (typeof LINKS)[number]["key"] | "";

export function Nav({ active = "" }: { active?: NavKey }) {
  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 5,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        padding: "16px 40px",
        background: c.paper,
        borderBottom: `2px solid ${c.ink}`,
        fontFamily: f.sans,
        color: c.ink,
      }}
    >
      <Link
        href="/"
        className="pinai-mark"
        style={{ display: "flex", alignItems: "center", gap: 10 }}
      >
        <LogoMark size={36} />
        <span style={{ fontFamily: f.serif, fontSize: 22 }}>PinAI</span>
      </Link>

      <nav
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26,
          fontSize: 14.5,
        }}
      >
        {LINKS.map((l) => (
          <Link
            key={l.key}
            href={l.href}
            style={{
              fontWeight: l.key === active ? 600 : 400,
              borderBottom: `2px solid ${
                l.key === active ? c.accent : "transparent"
              }`,
              paddingBottom: 2,
            }}
          >
            {l.label}
          </Link>
        ))}
      </nav>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Link href="/connexion" style={{ fontSize: 14.5, fontWeight: 500 }}>
          Se connecter
        </Link>
        <HLink
          href="/tarifs"
          style={{
            padding: "9px 16px",
            background: c.accent,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 10,
            boxShadow: `3px 3px 0 ${c.ink}`,
            fontSize: 14.5,
            fontWeight: 600,
          }}
          hover={{ background: c.accentHover, color: c.card }}
        >
          Essayer PinAI
        </HLink>
      </div>
    </header>
  );
}
