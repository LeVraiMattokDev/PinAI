"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { HButton, HLink } from "@/components/ui/interactive";
import Image from "next/image";
import { EtatVerification, useCaptcha } from "@/components/ui/Captcha";
import { CodeSlots, type CodeSlotsStatus } from "@/components/ui/CodeSlots";
import apercu from "../../../public/apercu-chat.png";
import { c, f, line } from "@/lib/theme";
import { LogoMark } from "@/components/ui/Logo";

const fieldStyle = {
  padding: "12px 13px",
  background: c.card,
  border: `1px solid ${c.edge}`,
  borderRadius: 10,
  fontSize: 15,
  color: c.ink,
} as const;

const labelStyle = { fontSize: 13, fontWeight: 600 } as const;

export function ConnexionView({
  startSignup = false,
  googleEnabled = false,
  next = "/chat",
}: {
  startSignup?: boolean;
  googleEnabled?: boolean;
  next?: string;
}) {
  const router = useRouter();
  const [signup, setSignup] = useState(startSignup);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captcha = useCaptcha();
  // Seconde étape : le mot de passe était juste, le compte attend le code de
  // son application. Les identifiants restent en mémoire le temps de la saisie.
  const [etapeCode, setEtapeCode] = useState(false);
  const [statutCode, setStatutCode] = useState<CodeSlotsStatus>("idle");
  const [secours, setSecours] = useState("");

  async function confirmerCode(otp: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await signIn("credentials", { email, password, otp, captcha: await captcha.prendre(), redirect: false });
      if (result?.error) {
        setStatutCode("error");
        setError(
          result.code === "2fa-faux"
            ? "Ce code ne correspond pas. Vérifiez l'heure de votre téléphone, ou utilisez un code de secours."
            : "La connexion a échoué. Réessayez.",
        );
        return;
      }
      setStatutCode("success");
      router.push(next);
      router.refresh();
    } catch {
      setError("Le serveur n'a pas répondu. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      if (signup) {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim() || undefined, email, password, captcha: await captcha.prendre() }),
        });
        if (!res.ok) {
          const detail = await res.json().catch(() => null);
          setError(detail?.error ?? "La création du compte a échoué.");
          return;
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        captcha: await captcha.prendre(),
        redirect: false,
      });

      if (result?.error && result.code === "2fa") {
        setStatutCode("idle");
        setEtapeCode(true);
        return;
      }
      if (result?.error) {
        setError(
          result.code === "captcha"
            ? "La vérification anti-robot a échoué. Réessayez."
            : "E-mail ou mot de passe incorrect.",
        );
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      // Un défi irrésoluble passe aussi par ici : prendre() rejette.
      setError("Le serveur n'a pas répondu. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="auth-login-shell"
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
        className="auth-login-form-pane"
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "34px 48px",
          borderRight: `1px solid ${c.edge}`,
        }}
      >
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <LogoMark size={34} />
          <span style={{ fontFamily: f.titre, fontSize: 22 }}>PinAI</span>
        </Link>

        {etapeCode ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", maxWidth: 400, width: "100%", margin: "0 auto", gap: 20, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <h1 style={{ margin: 0, fontFamily: f.affiche, fontWeight: 500, fontSize: 38, lineHeight: 1.15 }}>Code de vérification</h1>
              <p style={{ margin: 0, fontSize: 15.5, color: c.muted }}>Tapez le code à 6 chiffres de votre application d&apos;authentification.</p>
            </div>
            <CodeSlots
              autoFocus
              status={statutCode}
              disabled={busy}
              ariaLabel="Code de votre application"
              onChange={() => {
                if (statutCode !== "idle") setStatutCode("idle");
                setError(null);
              }}
              onComplete={(code) => void confirmerCode(code)}
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (secours.trim()) void confirmerCode(secours.trim());
              }}
              style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
            >
              <input value={secours} onChange={(e) => setSecours(e.target.value)} placeholder="Ou un code de secours" aria-label="Code de secours" style={{ ...fieldStyle, flex: "1 1 200px", fontFamily: f.mono }} />
              <button type="submit" disabled={busy} style={{ padding: "10px 16px", background: "transparent", color: c.ink, border: `1px solid ${c.edge}`, borderRadius: 10, fontWeight: 600, cursor: "pointer" }}>Valider</button>
            </form>
            {error ? <p role="alert" style={{ margin: 0, fontSize: 14, color: c.red }}>{error}</p> : null}
            <button type="button" onClick={() => { setEtapeCode(false); setError(null); }} style={{ alignSelf: "flex-start", background: "none", border: "none", padding: 0, color: c.faint, fontSize: 14, cursor: "pointer", textDecoration: "underline" }}>
              ← Revenir au mot de passe
            </button>
          </div>
        ) : (
        <form
          onSubmit={submit}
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
                fontFamily: f.affiche,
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
                ? "Une adresse et un mot de passe. Le forfait se choisit ensuite."
                : "Connectez-vous pour retrouver vos conversations."}
            </p>
          </div>

          {googleEnabled ? (
            <>
              <HButton
                onClick={() => void signIn("google", { callbackUrl: next })}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  padding: "11px 16px",
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 11,
                  fontSize: 15,
                  fontWeight: 500,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Continuer avec Google
              </HButton>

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
            </>
          ) : null}

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {signup ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                <label style={labelStyle} htmlFor="signup-nom">
                  Nom
                </label>
                <input
                  id="signup-nom"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Camille Moreau"
                  autoComplete="name"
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
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.ch"
                autoComplete="email"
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
                {signup ? (
                  <span style={{ fontSize: 13, color: c.faint }}>
                    8 caractères minimum
                  </span>
                ) : (
                  <Link
                    href="/mot-de-passe-oublie"
                    style={{ fontSize: 13, color: c.faint }}
                  >
                    Oublié ?
                  </Link>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                autoComplete={signup ? "new-password" : "current-password"}
                style={fieldStyle}
              />
            </div>

            <EtatVerification etat={captcha.etat} onRelancer={captcha.relancer} />

            {error ? (
              <p
                role="alert"
                style={{
                  margin: 0,
                  padding: "10px 12px",
                  background: c.redBg,
                  border: `1.5px solid ${c.red}`,
                  borderRadius: 10,
                  fontSize: 14,
                }}
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy}
              style={{
                textAlign: "center",
                padding: "13px 18px",
                background: busy ? c.accentHover : c.accent,
                color: c.card,
                border: `1px solid ${c.edge}`,
                borderRadius: 11,
                boxShadow: c.ombre,
                fontWeight: 600,
                fontSize: 15,
                cursor: busy ? "wait" : "pointer",
              }}
            >
              {busy
                ? "Un instant…"
                : signup
                  ? "Créer mon compte"
                  : "Se connecter"}
            </button>
          </div>

          <div style={{ display: "flex", gap: 6, fontSize: 14.5, color: c.muted }}>
            <span>
              {signup ? "Vous avez déjà un compte ?" : "Pas encore de compte ?"}
            </span>
            <button
              type="button"
              onClick={() => {
                setSignup((s) => !s);
                setError(null);
              }}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                fontSize: 14.5,
                fontWeight: 600,
                color: c.accentDeep,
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
        </form>
        )}

        <div style={{ display: "flex", gap: 20, fontSize: 13.5, color: c.faint }}>
          <Link href="/">← Retour au site</Link>
          <Link href="/statut">Statut</Link>
          <Link href="/contact">Contact</Link>
        </div>
      </div>

      <div
        className="auth-login-visual"
        style={{
          background: c.sand,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 26,
          // Pas de marge à droite : la capture sort du cadre, comme une
          // fenêtre de l'application posée sur le bord.
          padding: "56px 0 56px 60px",
          overflow: "hidden",
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: f.titre,
            fontSize: 29,
            lineHeight: 1.35,
            maxWidth: "22ch",
            textWrap: "pretty",
          }}
        >
          L&apos;assistant qui se souvient de vous.
        </p>
        <div
          style={{
            position: "relative",
            height: "min(60vh, 520px)",
            border: `1px solid ${c.edge}`,
            borderRight: "none",
            borderRadius: "16px 0 0 16px",
            background: c.paper,
            boxShadow: c.ombre,
            overflow: "hidden",
          }}
        >
          {/* Une vraie capture de l'application plutôt qu'un dessin : c'est ce
              que la personne retrouvera une fois connectée. */}
          <Image
            src={apercu}
            alt="Une conversation dans PinAI, avec la mémoire et l'historique dans la barre latérale."
            sizes="900px"
            style={{ position: "absolute", top: 0, left: 0, height: "100%", width: "auto", maxWidth: "none" }}
          />
        </div>
        <HLink
          href="/produit"
          style={{
            alignSelf: "flex-start",
            fontSize: 14,
            fontWeight: 600,
            borderBottom: `2px solid ${c.accent}`,
            paddingBottom: 2,
          }}
          hover={{ color: c.accentDeep }}
        >
          Découvrir le produit →
        </HLink>
      </div>
    </div>
  );
}
