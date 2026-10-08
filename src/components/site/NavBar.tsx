"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { HLink } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { DiscordLogo } from "@/components/ui/DiscordLogo";
// Pas d'effet aimant ici : le bouton glissait vers le curseur et venait
// recouvrir le menu du compte, juste à côté.
import { Reflet } from "@/components/ui/effets";
import { Chevron, Menu } from "@/components/ui/Menu";
import { useTextes } from "@/components/ui/Langue";
import { T_SITE } from "@/lib/textes/site";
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

const GROUPE_PRODUIT = ["produit", "pinbot", "pincode", "assistants", "teams"];
const GROUPE_RESSOURCES = ["changelog"];


const lienMenu = (actif: boolean) =>
  ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "7px 11px",
    border: "none",
    borderRadius: 999,
    background: actif ? c.blush : "transparent",
    color: actif ? c.ink : "#B5B3AE",
    fontSize: 15,
    fontWeight: actif ? 600 : 400,
    whiteSpace: "nowrap",
  }) as const;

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
  const t = useTextes(T_SITE).nav;
  // Le libellé suit la langue ; la clé et l'adresse, elles, ne changent pas.
  const libelle = (l: NavLink) => t.liens[l.key] ?? l.label;
  const ressources = [
    { libelle: t.documentation, href: "/documentation" },
    { libelle: t.console, href: "/console" },
    { libelle: t.statut, href: "/statut" },
    { libelle: t.contact, href: "/contact" },
  ];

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
          aria-label={t.principale}
          style={{ display: "flex", alignItems: "center", gap: 2, fontSize: 15 }}
        >
          {/* Sept liens à plat ne tenaient plus dans la barre : les pages du
              produit et les ressources passent dans deux menus, seuls les
              tarifs et le blog restent visibles d'un coup d'œil. */}
          <Menu
            declencheur={(ouvert) => (
              <>
                {t.produit} <Chevron ouvert={ouvert} />
              </>
            )}
            styleBouton={lienMenu(GROUPE_PRODUIT.includes(active))}
            styleBoutonOuvert={{ color: "#FFFFFF", background: c.blush }}
            largeur={260}
            entrees={links
              .filter((l) => GROUPE_PRODUIT.includes(l.key))
              .map((l) => ({ libelle: libelle(l), href: l.href, aide: t.aides[l.key] }))}
          />
          {links
            .filter((l) => !GROUPE_PRODUIT.includes(l.key) && !GROUPE_RESSOURCES.includes(l.key))
            .map((l) => (
              <HLink
                key={l.key}
                href={l.href}
                aria-current={l.key === active ? "page" : undefined}
                style={lienMenu(l.key === active)}
                hover={{ color: "#FFFFFF" }}
              >
                {libelle(l)}
              </HLink>
            ))}
          <Menu
            declencheur={(ouvert) => (
              <>
                {t.ressources} <Chevron ouvert={ouvert} />
              </>
            )}
            styleBouton={lienMenu(GROUPE_RESSOURCES.includes(active))}
            styleBoutonOuvert={{ color: "#FFFFFF", background: c.blush }}
            largeur={240}
            entrees={[
              ...links
                .filter((l) => GROUPE_RESSOURCES.includes(l.key))
                .map((l) => ({ libelle: libelle(l), href: l.href })),
              ...ressources,
            ]}
          />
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
              <Menu
                etiquette={t.compte(user.email)}
                alignement="droite"
                largeur={240}
                styleBouton={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "5px 10px 5px 5px",
                  background: c.card,
                  color: c.ink,
                  borderRadius: 99,
                  border: `1px solid ${c.edge}`,
                  fontSize: 15,
                }}
                styleBoutonOuvert={{ background: c.blush }}
                declencheur={(ouvert) => (
                  <>
                    <span
                      aria-hidden
                      style={{
                        width: 28,
                        height: 28,
                        flex: "0 0 28px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: c.clay,
                        borderRadius: 999,
                        fontSize: 12.5,
                        fontWeight: 600,
                      }}
                    >
                      {initials}
                    </span>
                    <span className="nav-username">
                      {user.name ?? user.email.split("@")[0]}
                    </span>
                    <Chevron ouvert={ouvert} />
                  </>
                )}
                entrees={[
                  { titre: user.email },
                  { libelle: t.parametres, href: "/parametres", icone: "⚙" },
                  { libelle: t.equipes, href: "/teams", icone: "◉" },
                  { libelle: t.console, href: "/console", icone: "⌘" },
                  { separateur: true },
                  {
                    libelle: t.deconnexion,
                    icone: "⎋",
                    onSelect: () => void signOut({ callbackUrl: "/" }),
                  },
                ]}
              />
              <HLink href="/chat" data-glare style={boutonAction} hover={boutonSurvol}>
                {t.ouvrirApp}
                <Reflet />
              </HLink>
            </>
          ) : (
            <>
              <Link
                href="/connexion"
                className="nav-signin"
                style={{ fontSize: 15, padding: "10px 12px" }}
              >
                {t.connexion}
              </Link>
              <HLink
                href="/connexion?mode=signup"
                data-glare
                style={boutonAction}
                hover={boutonSurvol}
              >
                {t.essayer}
                <Reflet />
              </HLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="nav-burger"
          aria-label={open ? t.fermerMenu : t.ouvrirMenu}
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
              {libelle(l)}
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
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><DiscordLogo size={18} /> {t.discord}</span>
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
                  {t.monCompte}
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
                  {t.ouvrirApp}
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
                  {t.connexion}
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
                  {t.essayer}
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
