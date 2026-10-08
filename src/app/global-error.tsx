"use client";

import { useEffect, useState } from "react";
import { COOKIE_LANGUE, langueDemandee } from "@/lib/langue-rules";

/**
 * Dernier filet : une exception levée par la mise en page racine elle-même,
 * que `error.tsx` ne peut pas rattraper puisqu'il vit à l'intérieur.
 *
 * Deux contraintes propres à ce fichier, vérifiées dans
 * node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md :
 *
 * 1. il remplace la mise en page racine, donc il doit porter lui-même ses
 *    balises `<html>` et `<body>` ;
 * 2. il ne reçoit ni `globals.css` ni les polices `next/font` — les variables
 *    `--font-sans` et consorts n'existent pas ici. D'où les piles de polices
 *    système écrites en clair, et les couleurs en hexadécimal plutôt que via
 *    `@/lib/theme` : on ne peut compter sur aucun style hérité.
 *
 * Étant un composant client, il ne peut pas exporter de `metadata` : le titre
 * passe par la balise `<title>` de React.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("rendu (racine):", error);
  }, [error]);
  // Hors de la mise en page racine, donc hors du contexte de langue : on
  // relit nous-mêmes le cookie et le navigateur.
  const [en] = useState(() => {
    if (typeof document === "undefined") return false;
    const cookie = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE_LANGUE}=`))?.split("=")[1];
    return langueDemandee(cookie, navigator.languages.join(",")) === "en";
  });

  return (
    <html lang={en ? "en" : "fr"}>
      <body style={{ margin: 0, background: "#f5f4ed", color: "#3a281e" }}>
        <title>{en ? "Error · PinAI" : "Erreur · PinAI"}</title>
        <main
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: 24,
            fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
            lineHeight: 1.6,
          }}
        >
          <section style={{ maxWidth: 520 }}>
            <h1
              style={{
                margin: 0,
                fontFamily: "Newsreader, Georgia, serif",
                fontSize: 42,
                fontWeight: 500,
                lineHeight: 1.15,
              }}
            >
              {en ? "The site is briefly unavailable" : "Le site est momentanément indisponible"}
            </h1>
            <p style={{ margin: "14px 0 0", color: "#6b5749" }}>
              {en ? "We've logged the incident. Try again in a moment." : "L'incident est enregistré de notre côté. Réessayez dans un instant."}
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 26 }}>
              <button
                type="button"
                onClick={() => retry()}
                style={{
                  padding: "11px 16px",
                  background: "#b44f31",
                  color: "#fdfbf4",
                  border: "2px solid #3a281e",
                  borderRadius: 10,
                  font: "inherit",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {en ? "Try again" : "Réessayer"}
              </button>
              {/* Volontairement une ancre native et non `next/link` : on
                  arrive ici parce que la mise en page racine elle-même a
                  échoué. Une navigation côté client rejouerait le même arbre
                  cassé ; un chargement complet repart d'une page neuve.
                  `retry()` ci-dessus couvre déjà la reprise à chaud. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                style={{
                  padding: "11px 16px",
                  background: "#fdfbf4",
                  color: "#3a281e",
                  border: "2px solid #3a281e",
                  borderRadius: 10,
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                {en ? "Back to the home page" : "Revenir à l'accueil"}
              </a>
            </div>

            {error.digest ? (
              <p
                style={{
                  margin: "24px 0 0",
                  fontFamily: "ui-monospace, SFMono-Regular, monospace",
                  fontSize: 12,
                  color: "#75655a",
                }}
              >
                {en ? "Reference to send us:" : "Référence à nous transmettre :"} {error.digest}
              </p>
            ) : null}
          </section>
        </main>
      </body>
    </html>
  );
}
