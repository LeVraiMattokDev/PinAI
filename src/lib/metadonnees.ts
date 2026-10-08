import "server-only";

import type { Metadata } from "next";

/**
 * Titre et description d'une page publique.
 *
 * Toutes les pages portaient le même titre — celui du site — et la même
 * description : dans une liste de résultats, dix lignes identiques, et rien
 * qui dise laquelle ouvrir. Ce qui est écrit ici est ce que lisent Google et
 * les aperçus de liens, pas ce que lit le visiteur : le texte des pages, lui,
 * reste dans la console.
 *
 * `alternates.canonical` désigne l'adresse de référence. Sans elle, la même
 * page atteinte avec un paramètre de suivi (`?utm_source=…`) compte comme une
 * page de plus, et les deux se font concurrence.
 */
/**
 * L'image d'aperçu, à répéter sur chaque page qui décrit son Open Graph.
 *
 * Next ne fait pas descendre l'image de `opengraph-image.tsx` sur une page qui
 * déclare son propre bloc `openGraph` : elle disparaît alors sans rien dire,
 * et le lien partagé redevient une ligne de texte. Vérifié à la main sur la
 * page Tarifs avant d'écrire ceci.
 */
export const IMAGE_APERCU = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "PinAI, l'assistant qui ne repart pas de zéro",
};

/**
 * Ce que chaque bloc Open Graph répète. Un bloc de page remplace celui du
 * layout en entier, sans fusion : sans cette répétition, toutes les pages
 * perdaient la langue et le nom du site dans leurs aperçus.
 */
export const OG_COMMUN = { siteName: "PinAI", locale: "fr_CH", alternateLocale: "en_GB" } as const;

/**
 * Le titre d'onglet, sans doubler la marque : le gabarit du layout ajoute
 * « · PinAI », ce qui donnait « Bien démarrer avec PinAI · PinAI ».
 */
export function titreDePage(titre: string): Metadata["title"] {
  return /\bPinAI\b/.test(titre) ? { absolute: titre } : titre;
}

export const titreComplet = (titre: string) => (/\bPinAI\b/.test(titre) ? titre : `${titre} · PinAI`);

export function metaPage(
  titre: string,
  description: string,
  chemin: string,
): Metadata {
  return {
    title: titreDePage(titre),
    description,
    alternates: { canonical: chemin },
    openGraph: {
      ...OG_COMMUN,
      title: titreComplet(titre),
      description,
      url: chemin,
      type: "website",
      images: [IMAGE_APERCU],
    },
  };
}
