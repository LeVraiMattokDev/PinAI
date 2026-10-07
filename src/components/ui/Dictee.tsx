"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import { c } from "@/lib/theme";

// WebGL et ogl ne se chargent qu'à la première dictée, et jamais côté serveur.
const Orbe = dynamic(() => import("@/components/ui/Orbe").then((m) => m.Orbe), { ssr: false });

/**
 * Le bouton micro des champs de saisie : on parle, le texte s'écrit.
 *
 * Rien ne part chez le fournisseur de reconnaissance du navigateur : Chrome
 * enverrait la voix à Google, ce que la promesse de confidentialité de
 * PinAI interdit. L'enregistrement passe par le serveur, comme un message.
 */

const DUREE_MAX_S = 120;
const FREQUENCE = 16_000;

type Etat = "repos" | "ecoute" | "transcription";

/** WAV 16 kHz mono : le seul format que tous les fournisseurs acceptent. */
async function versWav(enregistrement: Blob): Promise<string> {
  const contexte = new AudioContext();
  try {
    const source = await contexte.decodeAudioData(await enregistrement.arrayBuffer());
    const longueur = Math.max(1, Math.ceil(source.duration * FREQUENCE));
    const horsLigne = new OfflineAudioContext(1, longueur, FREQUENCE);
    const lecteur = horsLigne.createBufferSource();
    lecteur.buffer = source;
    lecteur.connect(horsLigne.destination);
    lecteur.start();
    const echantillons = (await horsLigne.startRendering()).getChannelData(0);

    const octets = new DataView(new ArrayBuffer(44 + echantillons.length * 2));
    const texte = (pos: number, s: string) => [...s].forEach((ch, i) => octets.setUint8(pos + i, ch.charCodeAt(0)));
    texte(0, "RIFF");
    octets.setUint32(4, 36 + echantillons.length * 2, true);
    texte(8, "WAVEfmt ");
    octets.setUint32(16, 16, true);
    octets.setUint16(20, 1, true);
    octets.setUint16(22, 1, true);
    octets.setUint32(24, FREQUENCE, true);
    octets.setUint32(28, FREQUENCE * 2, true);
    octets.setUint16(32, 2, true);
    octets.setUint16(34, 16, true);
    texte(36, "data");
    octets.setUint32(40, echantillons.length * 2, true);
    echantillons.forEach((v, i) => octets.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));

    // Par tranches : `String.fromCharCode(...tout)` dépasse la pile au-delà
    // de quelques secondes de son.
    const brut = new Uint8Array(octets.buffer);
    let binaire = "";
    for (let i = 0; i < brut.length; i += 0x8000) binaire += String.fromCharCode(...brut.subarray(i, i + 0x8000));
    return btoa(binaire);
  } finally {
    void contexte.close();
  }
}

export function BoutonDictee({
  onTexte,
  onErreur,
  disabled,
}: {
  onTexte: (texte: string) => void;
  onErreur: (message: string) => void;
  disabled?: boolean;
}) {
  const [etat, setEtat] = useState<Etat>("repos");
  const [secondes, setSecondes] = useState(0);
  // Rendu côté serveur, on ne sait pas si le navigateur enregistre : le
  // bouton n'apparaît qu'une fois monté, sans décalage d'hydratation.
  const [possible, setPossible] = useState(false);
  const enregistreur = useRef<MediaRecorder | null>(null);
  const minuterie = useRef<ReturnType<typeof setInterval> | null>(null);
  const sobre = useReducedMotion();
  /** Le volume de la voix, de 0 à 1, que l'orbe lit à chaque image. */
  const niveau = useRef(0);
  const ecouteVolume = useRef<{ ctx: AudioContext; image: number } | null>(null);

  // Mesuré dans le navigateur, sur le flux du micro : rien de plus ne part.
  const mesurerVolume = (flux: MediaStream) => {
    const ctx = new AudioContext();
    const analyseur = ctx.createAnalyser();
    analyseur.fftSize = 1024;
    ctx.createMediaStreamSource(flux).connect(analyseur);
    const echantillons = new Float32Array(analyseur.fftSize);
    const tour = () => {
      analyseur.getFloatTimeDomainData(echantillons);
      let somme = 0;
      for (const v of echantillons) somme += v * v;
      niveau.current = Math.min(1, Math.sqrt(somme / echantillons.length) * 7);
      if (ecouteVolume.current) ecouteVolume.current.image = requestAnimationFrame(tour);
    };
    ecouteVolume.current = { ctx, image: requestAnimationFrame(tour) };
  };
  const arreterVolume = () => {
    if (!ecouteVolume.current) return;
    cancelAnimationFrame(ecouteVolume.current.image);
    void ecouteVolume.current.ctx.close();
    ecouteVolume.current = null;
    niveau.current = 0;
  };

  useEffect(() => {
    const t = setTimeout(() => setPossible(typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)), 0);
    return () => clearTimeout(t);
  }, []);

  // Une page quittée en pleine dictée libère le micro.
  useEffect(() => () => {
    if (minuterie.current) clearInterval(minuterie.current);
    if (ecouteVolume.current) {
      cancelAnimationFrame(ecouteVolume.current.image);
      void ecouteVolume.current.ctx.close();
    }
    enregistreur.current?.stream.getTracks().forEach((piste) => piste.stop());
  }, []);

  async function commencer() {
    let flux: MediaStream;
    try {
      flux = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onErreur("Le micro est refusé. Autorisez-le dans les réglages du navigateur pour dicter.");
      return;
    }
    const morceaux: Blob[] = [];
    const rec = new MediaRecorder(flux);
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) morceaux.push(e.data);
    };
    rec.onstop = async () => {
      arreterVolume();
      flux.getTracks().forEach((piste) => piste.stop());
      if (minuterie.current) clearInterval(minuterie.current);
      setEtat("transcription");
      try {
        const audio = await versWav(new Blob(morceaux, { type: rec.mimeType }));
        const r = await fetch("/api/dictee", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audio, format: "wav" }),
        });
        const corps = await r.json().catch(() => null);
        if (!r.ok) throw new Error(corps?.error ?? "La dictée n'a pas pu être transcrite.");
        if (corps?.texte) onTexte(corps.texte);
        else onErreur("Aucune parole reconnue. Rapprochez-vous du micro et réessayez.");
      } catch (e) {
        onErreur(e instanceof Error ? e.message : "La dictée n'a pas pu être transcrite.");
      } finally {
        setEtat("repos");
      }
    };
    enregistreur.current = rec;
    rec.start();
    if (!sobre) mesurerVolume(flux);
    setSecondes(0);
    setEtat("ecoute");
    const debut = Date.now();
    minuterie.current = setInterval(() => {
      const s = Math.floor((Date.now() - debut) / 1000);
      setSecondes(s);
      if (s >= DUREE_MAX_S && rec.state === "recording") rec.stop();
    }, 250);
  }

  if (!possible) return null;

  const ecoute = etat === "ecoute";
  const libelle = ecoute ? "Arrêter la dictée" : etat === "transcription" ? "Transcription en cours" : "Dicter un message";
  return (
    <span style={{ position: "relative", display: "inline-flex", flex: "none" }}>
    {ecoute && !sobre ? (
      // Au-dessus du bouton, calée sur son bord droit : centrée, elle
      // déborderait de l'écran sur téléphone, le bouton étant tout à droite.
      <span style={{ position: "absolute", right: -14, bottom: "calc(100% + 12px)", pointerEvents: "none", filter: `drop-shadow(0 12px 30px ${c.signatureHalo})` }}>
        <Orbe niveau={niveau} />
      </span>
    ) : null}
    <button
      type="button"
      aria-label={libelle}
      title={libelle}
      aria-pressed={ecoute}
      disabled={disabled || etat === "transcription"}
      onClick={(e) => {
        e.stopPropagation();
        if (ecoute) enregistreur.current?.stop();
        else if (etat === "repos") void commencer();
      }}
      style={{
        flex: "none",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        height: 36,
        minWidth: 36,
        padding: ecoute ? "0 12px" : 0,
        borderRadius: 999,
        border: `1px solid ${ecoute ? c.red : c.edge}`,
        background: ecoute ? c.redBg : "transparent",
        color: ecoute ? c.red : c.muted,
        cursor: disabled ? "not-allowed" : "pointer",
        fontSize: 13,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {etat === "transcription" ? (
        <span
          aria-hidden
          className="pinai-tourne"
          style={{ width: 14, height: 14, borderRadius: "50%", border: `2px solid ${c.edge}`, borderTopColor: c.muted }}
        />
      ) : ecoute ? (
        <>
          <span aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: c.red }} />
          {Math.floor(secondes / 60)}:{String(secondes % 60).padStart(2, "0")}
        </>
      ) : (
        <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      )}
    </button>
    </span>
  );
}

/** Ajoute la dictée à ce qui est déjà écrit, séparée par une espace. */
export function ajouterDictee(brouillon: string, texte: string): string {
  const avant = brouillon.trimEnd();
  return avant ? `${avant} ${texte}` : texte;
}
