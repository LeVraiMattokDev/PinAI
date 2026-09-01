"use client";

import { useState } from "react";
import Link from "next/link";
import { HButton, HLink } from "@/components/ui/interactive";
import { Hatch } from "@/components/ui/Placeholder";
import { c, f, line } from "@/lib/theme";

const fieldStyle = {
  padding: "12px 13px",
  background: c.card,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 10,
  fontSize: 15,
  color: c.ink,
  outline: "none",
} as const;

const labelStyle = { fontSize: 13, fontWeight: 600 } as const;

export function ConnexionView({ startSignup = false }: { startSignup?: boolean }) {
  const [signup, setSignup] = useState(startSignup);

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        minHeight: "100vh",
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 16,
        lineHeight: 1.6,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "34px 48px",
          borderRight: `2px solid ${c.ink}`,
        }}
      >
        <Link
          href="/"
          style={{ display: "flex", alignItems: "center", gap: 10 }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              flex: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: c.accent,
              border: `2px solid ${c.ink}`,
              borderRadius: 9,
              fontFamily: f.serif,
              fontSize: 20,
              color: c.card,
            }}
          >
            P
          </div>
          <span style={{ fontFamily: f.serif, fontSize: 22 }}>PinAI</span>
        </Link>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            maxWidth: 400,
            width: "100%",
            margin: "0 auto",
            gap: 20,
            padding: "40px 0",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h1
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontWeight: 500,
                fontSize: 38,
                lineHeight: 1.15,
                letterSpacing: "-0.015em",
              }}
            >
              {signup ? "Créer un compte" : "Content de vous revoir"}
            </h1>
            <p style={{ margin: 0, fontSize: 15.5, color: c.muted }}>
              {signup
                ? "50 messages offerts, sans carte bancaire."
                : "Connectez-vous pour retrouver vos tableaux."}
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {["Continuer avec Google", "Continuer avec Apple"].map((label) => (
              <HButton
                key={label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  padding: "11px 16px",
                  background: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 11,
                  fontSize: 15,
                  fontWeight: 500,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                {label}
              </HButton>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: c.faint,
              fontSize: 13,
            }}
          >
            <span
              style={{
                flex: 1,
                height: 1.5,
                background: line(0.2),
                display: "block",
              }}
            />
            ou
            <span
              style={{
                flex: 1,
                height: 1.5,
                background: line(0.2),
                display: "block",
              }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {signup ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <label style={labelStyle} htmlFor="signup-nom">
                  Nom
                </label>
                <input
                  id="signup-nom"
                  placeholder="Camille Moreau"
                  style={fieldStyle}
                />
              </div>
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <label style={labelStyle} htmlFor="auth-email">
                E-mail
              </label>
              <input
                id="auth-email"
                type="email"
                placeholder="vous@exemple.ch"
                style={fieldStyle}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                }}
              >
                <label style={labelStyle} htmlFor="auth-password">
                  Mot de passe
                </label>
                <a href="#" style={{ fontSize: 13, color: c.faint }}>
                  Oublié ?
                </a>
              </div>
              <input
                id="auth-password"
                type="password"
                placeholder="••••••••••"
                style={fieldStyle}
              />
            </div>
            <HLink
              href="/chat"
              style={{
                textAlign: "center",
                padding: "13px 18px",
                background: c.accent,
                color: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 11,
                boxShadow: `3px 3px 0 ${c.ink}`,
                fontWeight: 600,
              }}
              hover={{ background: c.accentHover, color: c.card }}
            >
              {signup ? "Créer mon compte" : "Se connecter"}
            </HLink>
          </div>

          <div style={{ display: "flex", gap: 6, fontSize: 14.5, color: c.muted }}>
            <span>
              {signup ? "Vous avez déjà un compte ?" : "Pas encore de compte ?"}
            </span>
            <button
              type="button"
              onClick={() => setSignup((s) => !s)}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                fontSize: 14.5,
                fontWeight: 600,
                color: c.accent,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              {signup ? "Se connecter" : "En créer un"}
            </button>
          </div>

          {signup ? (
            <p
              style={{
                margin: 0,
                fontSize: 12.5,
                color: c.faint,
                textWrap: "pretty",
              }}
            >
              En créant un compte, vous acceptez les{" "}
              <Link
                href="/legal?doc=terms"
                style={{ color: c.faint, textDecoration: "underline" }}
              >
                conditions d&apos;utilisation
              </Link>{" "}
              et la{" "}
              <Link
                href="/legal?doc=privacy"
                style={{ color: c.faint, textDecoration: "underline" }}
              >
                politique de confidentialité
              </Link>
              .
            </p>
          ) : null}
        </div>

        <div style={{ display: "flex", gap: 20, fontSize: 13.5, color: c.faint }}>
          <Link href="/">← Retour au site</Link>
          <Link href="/statut">Statut</Link>
          <Link href="/contact">Contact</Link>
        </div>
      </div>

      <div
        style={{
          background: c.sand,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 26,
          padding: "56px 60px",
        }}
      >
        <blockquote
          style={{
            margin: 0,
            fontFamily: f.serif,
            fontSize: 29,
            lineHeight: 1.35,
            maxWidth: "22ch",
            textWrap: "pretty",
          }}
        >
          « J&apos;ai retrouvé en une minute une référence que je cherchais
          depuis trois semaines. »
        </blockquote>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 38,
              height: 38,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: c.clay,
              border: `1.5px solid ${c.ink}`,
              borderRadius: "50%",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            LR
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.3 }}
          >
            <span style={{ fontSize: 14.5, fontWeight: 500 }}>
              Léa Ruffieux
            </span>
            <span style={{ fontSize: 13, color: c.faint }}>
              Architecte d&apos;intérieur, Fribourg
            </span>
          </div>
        </div>
        <Hatch label="capture — tableau regroupé par thème" height={280} />
      </div>
    </div>
  );
}
