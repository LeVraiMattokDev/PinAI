"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HLink } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { DiscordLogo } from "@/components/ui/DiscordLogo";
import { Aimant, Reflet } from "@/components/ui/effets";
import { c, f, line } from "@/lib/theme";

/**
 * Barre de navigation.
 *
 * Elle connaît la session : un visiteur voit « Se connecter », quelqu'un de
 * déjà connecté voit son compte et un accès direct à l'app. Sous 860 pixels,
 * les liens passent dans un panneau dépliant — les règles correspondantes
 * sont dans globals.css, les media queries n'existant pas en style en ligne.
 */

export type NavLink = { key: string; label: string; href: string };

/** La pilule claire de la maquette, seul aplat lumineux de l'en-tête. */
const boutonAction = {
  position: "relative",
  overflow: "hidden",
  display: "inline-block",
  padding: "10px 18px",
  background: c.accentDeep,
  color: c.card,
  borderRadius: 999,
  fontSize: 15,
  fontWeight: 600,
  whiteSpace: "nowrap",
} as const;

const boutonSurvol = { background: c.accentHover, color: c.card };

export function NavBar({
  links,
  active,
  user,
}: {
  links: NavLink[];
  active: string;
  user: { name: string | null; email: string } | null;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const initials = user
    ? (user.name?.trim() || user.email).slice(0, 2).toUpperCase()
    : "";

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        // Le fond devient translucide au défilement : le contenu qui passe
        // dessous reste deviné, sans jamais gêner la lecture.
        background: scrolled ? "rgba(19,19,18,0.82)" : c.paper,
        backdropFilter: scrolled ? "blur(10px)" : undefined,
        WebkitBackdropFilter: scrolled ? "blur(10px)" : undefined,
        borderBottom: `1px solid ${scrolled ? c.edge : "transparent"}`,
        fontFamily: f.sans,
        color: c.ink,
        transition: "background 160ms ease, border-color 160ms ease",
      }}
    >
      <div
        className="nav-bar"
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "16px 48px",
        }}
      >
        <Link
          href="/"
          className="pinai-mark"
          style={{ display: "flex", alignItems: "center", gap: 10, flex: "none" }}
        >
          <LogoMark size={34} />
          <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.01em" }}>PinAI</span>
        </Link>

        <nav
          className="nav-links"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 15,
          }}
        >
          {links.map((l) => (
            <HLink
              key={l.key}
              href={l.href}
              aria-current={l.key === active ? "page" : undefined}
              style={{
                padding: "7px 10px",
                borderRadius: 999,
                color: l.key === active ? c.ink : "#B5B3AE",
                fontWeight: l.key === active ? 600 : 400,
                background: l.key === active ? c.blush : "transparent",
                whiteSpace: "nowrap",
              }}
              hover={{ color: "#FFFFFF" }}
            >
              {l.label}
            </HLink>
          ))}
        </nav>

        <a
          href="https://discord.gg/kYfsfvm5tn"
          target="_blank"
          rel="noreferrer"
          className="nav-discord"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 13px",
            border: `1px solid ${c.edge}`,
            borderRadius: 999,
            background: "transparent",
            color: "#B5B3AE",
            fontSize: 14.5,
            fontWeight: 500,
            whiteSpace: "nowrap",
          }}
        >
          <DiscordLogo size={17} />
          Discord
        </a>

        <div
          className="nav-actions"
          style={{ display: "flex", alignItems: "center", gap: 10, flex: "none" }}
        >
          {user ? (
            <>
              <Link
                href="/parametres"
                title={user.email}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "5px 10px 5px 5px",
                  boxSizing: "border-box",
                  background: c.card,
                  borderRadius: 99,
                  border: `1px solid ${c.edge}`,
                  fontSize: 15,
                }}
              >
                <span
                  style={{
                    width: 28,
                    minWidth: 28,
                    height: 28,
                    flex: "0 0 28px",
                    boxSizing: "border-box",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: c.clay,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 999,
                    overflow: "hidden",
                    lineHeight: 1,
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  {initials}
                </span>
                <span className="nav-username">
                  {user.name ?? user.email.split("@")[0]}
                </span>
              </Link>
              <HLink href="/chat" data-magnet data-glare style={boutonAction} hover={boutonSurvol}>
                Ouvrir l&apos;app
                <Reflet />
                <Aimant />
              </HLink>
            </>
          ) : (
            <>
              <Link
                href="/connexion"
                className="nav-signin"
                style={{ fontSize: 15, padding: "10px 12px" }}
              >
                Se connecter
              </Link>
              <HLink
                href="/connexion?mode=signup"
                data-magnet
                data-glare
                style={boutonAction}
                hover={boutonSurvol}
              >
                Essayer PinAI
                <Reflet />
                <Aimant />
              </HLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="nav-burger"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          style={{
            display: "none",
            width: 40,
            height: 40,
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            flexDirection: "column",
            background: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            cursor: "pointer",
          }}
        >
          <span
            style={{
              width: 17,
              height: 2,
              background: c.ink,
              display: "block",
              transform: open ? "translateY(3px) rotate(45deg)" : undefined,
              transition: "transform 150ms ease",
            }}
          />
          <span
            style={{
              width: 17,
              height: 2,
              background: c.ink,
              display: "block",
              opacity: open ? 0 : 1,
              transition: "opacity 150ms ease",
            }}
          />
          <span
            style={{
              width: 17,
              height: 2,
              background: c.ink,
              display: "block",
              transform: open ? "translateY(-3px) rotate(-45deg)" : undefined,
              transition: "transform 150ms ease",
            }}
          />
        </button>
      </div>

      {open ? (
        <div
          className="nav-panel"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            padding: "10px 20px 18px",
            borderTop: `1px solid ${line(0.2)}`,
            background: c.paper,
          }}
        >
          {links.map((l) => (
            <Link
              key={l.key}
              href={l.href}
              onClick={() => setOpen(false)}
              style={{
                padding: "11px 12px",
                borderRadius: 9,
                fontSize: 17,
                fontWeight: l.key === active ? 600 : 400,
                background: l.key === active ? c.blush : "transparent",
              }}
            >
              {l.label}
            </Link>
          ))}
          <a
            href="https://discord.gg/kYfsfvm5tn"
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 8,
              padding: "11px 12px",
              borderRadius: 9,
              border: `1px solid ${c.edge}`,
              background: "#5865F2",
              color: "#fff",
              fontSize: 17,
              fontWeight: 600,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><DiscordLogo size={18} /> Rejoindre le Discord</span>
            <span aria-hidden>↗</span>
          </a>
          <div
            style={{
              display: "flex",
              gap: 10,
              marginTop: 10,
              paddingTop: 14,
              borderTop: `1px solid ${line(0.2)}`,
            }}
          >
            {user ? (
              <>
                <Link
                  href="/parametres"
                  onClick={() => setOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "11px 14px",
                    border: `1px solid ${c.edge}`,
                    borderRadius: 10,
                    background: c.card,
                    fontWeight: 600,
                    fontSize: 16.5,
                  }}
                >
                  Mon compte
                </Link>
                <Link
                  href="/chat"
                  onClick={() => setOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "11px 14px",
                    background: c.accentDeep,
                    color: c.card,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: 16.5,
                  }}
                >
                  Ouvrir l&apos;app
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/connexion"
                  onClick={() => setOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "11px 14px",
                    border: `1px solid ${c.edge}`,
                    borderRadius: 10,
                    background: c.card,
                    fontWeight: 600,
                    fontSize: 16.5,
                  }}
                >
                  Se connecter
                </Link>
                <Link
                  href="/connexion?mode=signup"
                  onClick={() => setOpen(false)}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "11px 14px",
                    background: c.accentDeep,
                    color: c.card,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: 16.5,
                  }}
                >
                  Essayer PinAI
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
