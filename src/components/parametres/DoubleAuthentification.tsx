"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CodeSlots, type CodeSlotsStatus } from "@/components/ui/CodeSlots";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_DOUBLE_AUTH } from "@/lib/textes/parametres";
import { c, f, line } from "@/lib/theme";

type Etape =
  | { quoi: "repos" }
  | { quoi: "preparation"; qr: string; secret: string; uri: string }
  | { quoi: "codes"; codes: string[] }
  | { quoi: "retrait" };

/**
 * La double authentification par application, depuis les paramètres.
 *
 * Activer se fait en trois gestes : scanner le QR code, taper le premier
 * code (qui prouve que l'application est bien réglée), noter les codes de
 * secours, montrés une seule fois. La retirer demande un code : une session
 * restée ouverte ne doit pas suffire à enlever la protection.
 */
export function DoubleAuthentification({
  active,
  possible,
  exigeePourAdmin,
}: {
  active: boolean;
  /** Faux pour un compte Google : c'est Google qui protège cette porte. */
  possible: boolean;
  /** Vrai pour un administrateur à qui la console est fermée sans elle. */
  exigeePourAdmin: boolean;
}) {
  const router = useRouter();
  const t = useTextes(T_DOUBLE_AUTH);
  const [etape, setEtape] = useState<Etape>({ quoi: "repos" });
  const [statut, setStatut] = useState<CodeSlotsStatus>("idle");
  const [erreur, setErreur] = useState<string | null>(null);
  const [secours, setSecours] = useState("");
  const [occupe, setOccupe] = useState(false);

  async function appeler(corps: Record<string, string>) {
    setOccupe(true);
    setErreur(null);
    try {
      const r = await fetch("/api/account/2fa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw new Error(d?.error ?? t.echec);
      return d;
    } finally {
      setOccupe(false);
    }
  }

  async function preparer() {
    try {
      const d = await appeler({ action: "preparer" });
      setStatut("idle");
      setEtape({ quoi: "preparation", qr: d.qr, secret: d.secret, uri: d.uri });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : t.echec);
    }
  }

  async function activer(code: string) {
    try {
      const d = await appeler({ action: "activer", code });
      setStatut("success");
      setTimeout(() => setEtape({ quoi: "codes", codes: d.codes }), 700);
    } catch (e) {
      setStatut("error");
      setErreur(e instanceof Error ? e.message : t.codeFaux);
    }
  }

  async function retirer(code: string) {
    try {
      await appeler({ action: "desactiver", code });
      setStatut("success");
      setTimeout(() => {
        setEtape({ quoi: "repos" });
        router.refresh();
      }, 700);
    } catch (e) {
      setStatut("error");
      setErreur(e instanceof Error ? e.message : t.codeFaux);
    }
  }

  const bouton = {
    alignSelf: "flex-start",
    padding: "9px 16px",
    border: `1px solid ${c.edge}`,
    borderRadius: 10,
    background: "transparent",
    color: c.ink,
    fontSize: 14,
    fontWeight: 600,
    cursor: occupe ? "wait" : "pointer",
  } as const;

  return (
    <section
      id="double-authentification"
      style={{ display: "flex", flexDirection: "column", gap: 14, padding: "20px 22px", background: c.card, border: `1px solid ${exigeePourAdmin && !active ? c.signature : c.edge}`, borderRadius: 14 }}
    >
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{t.titre}</h2>
        <span style={{ fontSize: 13, color: active ? c.greenText : c.faint }}>{active ? t.active : t.desactivee}</span>
      </div>

      {!possible ? (
        <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
          {t.google}
        </p>
      ) : etape.quoi === "codes" ? (
        <>
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
            {t.codesNotes}
          </p>
          <ol style={{ margin: 0, padding: "14px 18px", display: "grid", gridTemplateColumns: "repeat(2, auto)", justifyContent: "start", gap: "6px 28px", background: c.sand, borderRadius: 10, fontFamily: f.mono, fontSize: 14, listStylePosition: "inside" }}>
            {etape.codes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ol>
          <HButton onClick={() => { setEtape({ quoi: "repos" }); router.refresh(); }} style={bouton} hover={{ background: c.blush }}>
            {t.jaiNote}
          </HButton>
        </>
      ) : etape.quoi === "preparation" ? (
        <>
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
            {t.scanner}
          </p>
          <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={etape.qr} alt={t.qrAlt} width={168} height={168} style={{ borderRadius: 10, border: `1px solid ${line(0.12)}` }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 13, color: c.faint }}>{t.sansCamera}</span>
              <code style={{ fontFamily: f.mono, fontSize: 13.5, wordBreak: "break-all" }}>{etape.secret}</code>
              <a href={etape.uri} style={{ fontSize: 13, color: c.muted, textDecoration: "underline" }}>
                {t.ouvrir}
              </a>
            </div>
          </div>
          <CodeSlots
            autoFocus
            status={statut}
            disabled={occupe}
            ariaLabel={t.codeApplication}
            onChange={() => {
              if (statut !== "idle") setStatut("idle");
              setErreur(null);
            }}
            onComplete={(code) => void activer(code)}
          />
        </>
      ) : etape.quoi === "retrait" ? (
        <>
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>{t.retraitTexte}</p>
          <CodeSlots
            autoFocus
            status={statut}
            disabled={occupe}
            ariaLabel={t.codeApplication}
            onChange={() => {
              if (statut !== "idle") setStatut("idle");
              setErreur(null);
            }}
            onComplete={(code) => void retirer(code)}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (secours.trim()) void retirer(secours.trim());
            }}
            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          >
            <input
              value={secours}
              onChange={(e) => setSecours(e.target.value)}
              placeholder={t.secoursPlaceholder}
              aria-label={t.secoursLabel}
              style={{ flex: "1 1 220px", padding: "9px 12px", background: c.sand, border: `1px solid ${c.edge}`, borderRadius: 10, color: c.ink, fontFamily: f.mono, fontSize: 13.5 }}
            />
            <button type="submit" style={bouton}>{t.valider}</button>
          </form>
        </>
      ) : (
        <>
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
            {active
              ? t.activeTexte
              : exigeePourAdmin
                ? t.exigeeTexte
                : t.inactiveTexte}
          </p>
          <HButton
            onClick={() => (active ? (setStatut("idle"), setEtape({ quoi: "retrait" })) : void preparer())}
            disabled={occupe}
            style={active ? bouton : { ...bouton, background: c.signature, color: c.card, border: "none" }}
            hover={active ? { background: c.blush } : { background: c.accentHover }}
          >
            {active ? t.retirer : t.activer}
          </HButton>
        </>
      )}

      {erreur ? (
        <p role="alert" style={{ margin: 0, fontSize: 13.5, color: c.red }}>
          {erreur}
        </p>
      ) : null}
    </section>
  );
}
