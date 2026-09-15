"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HLink } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { DiscordLogo } from "@/components/ui/DiscordLogo";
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
        background: scrolled ? "rgba(245,244,237,0.86)" : c.paper,
        backdropFilter: scrolled ? "blur(10px)" : undefined,
        WebkitBackdropFilter: scrolled ? "blur(10px)" : undefined,
        borderBottom: `2px solid ${c.ink}`,
        boxShadow: scrolled ? `0 3px 0 ${line(0.08)}` : undefined,
        fontFamily: f.sans,
        color: c.ink,
        transition: "background 160ms ease, box-shadow 160ms ease",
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
          padding: "12px 40px",
        }}
      >
        <Link
          href="/"
          className="pinai-mark"
          style={{ display: "flex", alignItems: "center", gap: 10, flex: "none" }}
        >
          <LogoMark size={34} />
          <span style={{ fontFamily: f.serif, fontSize: 22 }}>PinAI</span>
        </Link>

        <nav
          className="nav-links"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            fontSize: 14,
          }}
        >
          {links.map((l) => (
            <Link
              key={l.key}
              href={l.href}
              style={{
                padding: "7px 9px",
                borderRadius: 9,
                fontWeight: l.key === active ? 600 : 400,
                background: l.key === active ? c.blush : "transparent",
                border: `1.5px solid ${l.key === active ? c.ink : "transparent"}`,
                whiteSpace: "nowrap",
              }}
            >
              {l.label}
            </Link>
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
            padding: "8px 11px",
            border: "1.5px solid #404EED",
            borderRadius: 9,
            background: "#5865F2",
            color: "#fff",
            fontSize: 13.5,
            fontWeight: 600,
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
                  border: `1.5px solid ${c.ink}`,
                  fontSize: 13.5,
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
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 999,
                    overflow: "hidden",
                    lineHeight: 1,
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  {initials}
                </span>
                <span className="nav-username">
                  {user.name ?? user.email.split("@")[0]}
                </span>
              </Link>
              <HLink
                href="/chat"
                style={{
                  padding: "9px 16px",
                  background: c.accentDeep,
                  color: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 10,
                  boxShadow: `3px 3px 0 ${c.ink}`,
                  fontSize: 14.5,
                  fontWeight: 600,
                }}
                hover={{ background: c.accentHover, color: c.card }}
              >
                Ouvrir l&apos;app
              </HLink>
            </>
          ) : (
            <>
              <Link
                href="/connexion"
                className="nav-signin"
                style={{ fontSize: 14.5, fontWeight: 500, padding: "0 6px" }}
              >
                Se connecter
              </Link>
              <HLink
                href="/connexion?mode=signup"
                style={{
                  padding: "9px 16px",
                  background: c.accentDeep,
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
            border: `2px solid ${c.ink}`,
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
            borderTop: `1.5px solid ${line(0.2)}`,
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
                fontSize: 15,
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
              border: `1.5px solid ${c.ink}`,
              background: "#5865F2",
              color: "#fff",
              fontSize: 15,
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
              borderTop: `1.5px solid ${line(0.2)}`,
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
                    border: `2px solid ${c.ink}`,
                    borderRadius: 10,
                    background: c.card,
                    fontWeight: 600,
                    fontSize: 14.5,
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
                    border: `2px solid ${c.ink}`,
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: 14.5,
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
                    border: `2px solid ${c.ink}`,
                    borderRadius: 10,
                    background: c.card,
                    fontWeight: 600,
                    fontSize: 14.5,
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
                    border: `2px solid ${c.ink}`,
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: 14.5,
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
