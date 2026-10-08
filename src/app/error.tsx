"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Mascotte } from "@/components/ui/Mascotte";
import { useTextes } from "@/components/ui/Langue";
import { T_SITE } from "@/lib/textes/site";
import { c, f } from "@/lib/theme";

/**
 * Garde-fou d'erreur du site.
 *
 * Toute exception au rendu d'un composant serveur remontait jusqu'à l'écran
 * par défaut de Next.js : technique, en anglais, sans navigation ni marque.
 *
 * `error.tsx` ne peut pas réutiliser `SiteShell` : c'est un composant client,
 * et `Nav` lit la session côté serveur. On reprend donc les jetons de la
 * charte à la main, comme le fait déjà `teams/invitation/page.tsx`.
 *
 * On n'affiche jamais `error.message` : sur un composant serveur, Next ne
 * transmet en production qu'un message générique et un `digest`, et afficher
 * le texte brut d'une exception n'apprend rien à l'utilisateur tout en
 * risquant d'exposer un détail interne. Le `digest` est en revanche ce qui
 * permet de retrouver la trace côté serveur : on le montre, en petit.
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  // Next 16 nomme cette prop `retry` (et non plus `reset`) : elle refait la
  // récupération des données *et* le rendu, là où `reset` ne refait que le
  // rendu. Voir node_modules/next/dist/docs/01-app/03-api-reference/
  // 03-file-conventions/error.md.
  retry: () => void;
}) {
  const t = useTextes(T_SITE).erreur;
  useEffect(() => {
    console.error("rendu:", error);
  }, [error]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
      }}
    >
      <section style={{ maxWidth: 520 }}>
        <Mascotte pose="souffle" taille={96} />
        <span style={{ display: "block", marginTop: 16, fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
          {t.code}
        </span>
        <h1
          style={{
            margin: "12px 0 0",
            fontFamily: f.titre,
            fontSize: 42,
            fontWeight: 500,
            lineHeight: 1.15,
          }}
        >
          {t.titre}
        </h1>
        <p style={{ margin: "14px 0 0", color: c.muted }}>
          {t.texte}
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            marginTop: 26,
          }}
        >
          <button
            type="button"
            onClick={() => retry()}
            style={{
              padding: "11px 16px",
              background: c.accentDeep,
              color: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 10,
              font: "inherit",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {t.reessayer}
          </button>
          <Link
            href="/"
            style={{
              padding: "11px 16px",
              background: c.card,
              color: c.ink,
              border: `1px solid ${c.edge}`,
              borderRadius: 10,
              fontWeight: 600,
            }}
          >
            {t.accueil}
          </Link>
        </div>

        {error.digest ? (
          <p
            style={{
              margin: "24px 0 0",
              fontFamily: f.mono,
              fontSize: 12,
              color: c.faint,
            }}
          >
            {t.reference} {error.digest}
          </p>
        ) : null}
      </section>
    </main>
  );
}
