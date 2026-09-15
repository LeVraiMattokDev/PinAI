import "server-only";

import { appUrl } from "@/lib/app-url";

/**
 * Données structurées JSON-LD.
 *
 * À quoi ça sert, et à quoi ça ne sert pas — parce que le sujet est encombré
 * de promesses.
 *
 * Ce que dit la mesure : sur 14 200 pages étudiées par Schema App en 2025,
 * 71 % de celles citées par ChatGPT, Perplexity et les AI Overviews portaient
 * un type *précis*, contre 19 % pour les pages non citées qui se contentaient
 * d'un type générique. C'est la précision du type qui compte, pas sa présence.
 * D'où le choix ici de `SoftwareApplication` et `FAQPage` plutôt que d'un
 * `WebPage` posé partout.
 *
 * Ce que dit Google, en revanche : aucun balisage n'est *requis* pour les AI
 * Overviews, et il ne faut pas sur-investir dedans. Le balisage lève une
 * ambiguïté, il n'achète pas une citation — le fond, la fraîcheur et
 * l'autorité restent devant.
 *
 * Règle absolue : **ne décrire que ce que la page affiche vraiment**. Un
 * balisage qui promet une FAQ absente de l'écran est une pénalité, pas un
 * gain. C'est pourquoi les FAQ et les tarifs ci-dessous sont construits à
 * partir des mêmes données que le rendu, jamais réécrits à côté.
 */

/**
 * Sérialisation prête pour `dangerouslySetInnerHTML`.
 *
 * Réexportée depuis `json-ld.ts`, qui est pur et testé : l'échappement des
 * balises se casse en silence si on l'écrit de travers, et il vaut mieux qu'un
 * test s'en aperçoive.
 */
export { jsonLd } from "@/lib/json-ld";

const ORGANISATION_ID = () => `${appUrl()}/#organisation`;

/**
 * L'éditeur, décrit une fois pour tout le site.
 *
 * Posé dans la mise en page racine, donc présent sur chaque page. Les autres
 * blocs s'y rattachent par `@id` au lieu de le répéter : c'est ce qui permet à
 * un moteur de comprendre que l'article, le logiciel et l'association sont la
 * même entité.
 */
export function organisation(tagline: string) {
  const base = appUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANISATION_ID(),
    name: "PinAI",
    legalName: "PinStudio",
    url: base,
    description: tagline,
    logo: `${base}/logo-pinai.webp`,
    // Le canton est une vraie information sur le service — les données sont
    // hébergées en Valais, et c'est un argument de la page d'accueil.
    address: {
      "@type": "PostalAddress",
      addressRegion: "Valais",
      addressCountry: "CH",
    },
    sameAs: ["https://discord.gg/kYfsfvm5tn"],
  };
}

/**
 * Le logiciel lui-même, avec ses forfaits.
 *
 * `offers` reprend les forfaits réellement affichés sur la page Tarifs, prix
 * compris. Un moteur qui répond « combien coûte PinAI ? » a alors la réponse
 * sans avoir à la deviner dans une grille.
 */
export function logiciel(
  description: string,
  forfaits: { name: string; priceMonthlyCents: number; currency: string }[],
) {
  const base = appUrl();
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${base}/#logiciel`,
    name: "PinAI",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Assistant conversationnel",
    operatingSystem: "Web",
    url: base,
    description,
    inLanguage: "fr-CH",
    publisher: { "@id": ORGANISATION_ID() },
    offers: forfaits.map((f) => ({
      "@type": "Offer",
      name: f.name,
      price: (f.priceMonthlyCents / 100).toFixed(2),
      priceCurrency: f.currency,
      category: f.priceMonthlyCents === 0 ? "Gratuit" : "Abonnement mensuel",
      url: `${base}/tarifs`,
    })),
  };
}

/**
 * Les questions fréquentes.
 *
 * C'est le type qui pèse le plus dans les citations : les moteurs génératifs
 * répondent à des questions, et une paire question/réponse déjà formée leur
 * évite de la reconstruire. À ne poser que sur une page qui affiche vraiment
 * ces questions — ici, la page Tarifs.
 */
export function questionsFrequentes(faq: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

/** Un billet de blog ou un guide de la documentation. */
export function article({
  type,
  titre,
  description,
  chemin,
  publieLe,
  modifieLe,
}: {
  /** `TechArticle` pour la documentation : le sous-type précis vaut mieux. */
  type: "BlogPosting" | "TechArticle";
  titre: string;
  description: string;
  chemin: string;
  publieLe: string | null;
  modifieLe: string | null;
}) {
  const base = appUrl();
  return {
    "@context": "https://schema.org",
    "@type": type,
    headline: titre,
    description,
    inLanguage: "fr-CH",
    mainEntityOfPage: `${base}${chemin}`,
    ...(publieLe ? { datePublished: publieLe } : {}),
    ...(modifieLe ? { dateModified: modifieLe } : {}),
    author: { "@id": ORGANISATION_ID() },
    publisher: { "@id": ORGANISATION_ID() },
  };
}

/** Le chemin de fer, qui situe une page dans le site. */
export function filDAriane(etapes: { nom: string; chemin: string }[]) {
  const base = appUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: etapes.map((etape, rang) => ({
      "@type": "ListItem",
      position: rang + 1,
      name: etape.nom,
      item: `${base}${etape.chemin}`,
    })),
  };
}
