"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { c } from "@/lib/theme";
import { useTextes } from "@/components/ui/Langue";
import { T_CAPTCHA } from "@/lib/textes/captcha";

/**
 * La vérification anti-robot, côté navigateur : retrouver le nombre dont le
 * serveur a publié l'empreinte (voir `captcha-rules`). Elle se résout seule,
 * dès l'ouverture de la page, pendant qu'on tape son adresse.
 */

type Defi = { sel: string; defi: string; max: number; signature: string };

async function resoudre(): Promise<string> {
  const r = await fetch("/api/captcha", { cache: "no-store" });
  if (!r.ok) throw new Error("défi indisponible");
  const d: Defi = await r.json();
  const encodeur = new TextEncoder();
  for (let n = 0; n <= d.max; n++) {
    const tampon = await crypto.subtle.digest("SHA-256", encodeur.encode(d.sel + n));
    let hex = "";
    for (const octet of new Uint8Array(tampon)) hex += octet.toString(16).padStart(2, "0");
    if (hex === d.defi) return btoa(JSON.stringify({ sel: d.sel, nombre: n, signature: d.signature }));
  }
  throw new Error("défi sans solution");
}

/** Un défi vaut dix minutes ; on en reprend un avant, pour ne pas échouer au bord. */
const FRAICHEUR_MS = 8 * 60_000;

export type EtatCaptcha = "calcul" | "pret" | "erreur";

/**
 * Une solution prête d'avance, et la suivante dès qu'on l'a prise : le
 * serveur n'accepte chacune qu'une fois, et l'inscription en consomme deux
 * (création du compte, puis connexion).
 */
export function useCaptcha() {
  const [etat, setEtat] = useState<EtatCaptcha>("calcul");
  const courante = useRef<{ promesse: Promise<string>; depuis: number } | null>(null);

  const lancer = useCallback(() => {
    const promesse = resoudre();
    const entree = { promesse, depuis: Date.now() };
    courante.current = entree;
    setEtat("calcul");
    promesse.then(
      () => courante.current === entree && setEtat("pret"),
      () => courante.current === entree && setEtat("erreur"),
    );
    return promesse;
  }, []);

  useEffect(() => {
    // Hors du rendu de l'effet : lancer() pose un état.
    const t = setTimeout(lancer, 0);
    return () => clearTimeout(t);
  }, [lancer]);

  const prendre = useCallback(async () => {
    const c = courante.current;
    const promesse = c && Date.now() - c.depuis < FRAICHEUR_MS ? c.promesse : lancer();
    try {
      return await promesse;
    } finally {
      lancer();
    }
  }, [lancer]);

  return { etat, prendre, relancer: lancer };
}

export function EtatVerification({ etat, onRelancer }: { etat: EtatCaptcha; onRelancer: () => void }) {
  const t = useTextes(T_CAPTCHA);
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13.5, color: etat === "erreur" ? c.red : c.faint }}
    >
      {etat === "pret" ? (
        <svg aria-hidden width="15" height="15" viewBox="0 0 16 16" style={{ flex: "none" }}>
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke={c.greenText} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : etat === "calcul" ? (
        <span
          aria-hidden
          className="pinai-tourne"
          style={{ width: 13, height: 13, flex: "none", borderRadius: "50%", border: `2px solid ${c.edge}`, borderTopColor: c.muted }}
        />
      ) : null}
      {etat === "pret" ? (
        t.reussie
      ) : etat === "calcul" ? (
        t.calcul
      ) : (
        <>
          {t.impossible}
          <button
            type="button"
            onClick={onRelancer}
            style={{ background: "none", border: "none", padding: 0, color: c.ink, textDecoration: "underline", cursor: "pointer", fontSize: 13.5 }}
          >
            {t.reessayer}
          </button>
        </>
      )}
    </div>
  );
}
