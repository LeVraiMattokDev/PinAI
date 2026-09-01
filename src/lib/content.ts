/**
 * Contenu éditorial du blog.
 *
 * Un seul corps d'article est rédigé pour l'instant : les six billets
 * secondaires le réutilisent en attendant du vrai contenu, seuls le titre, le
 * tag et la date changent.
 */

export type BlockKind = "h" | "p" | "quote";

export type Post = {
  slug: string;
  tag: string;
  title: string;
  excerpt: string;
  meta: string;
  author: string;
  date: string;
  readingTime: string;
  featured?: boolean;
};

export const POSTS: Post[] = [
  {
    slug: "ce-quun-assistant-devrait-retenir",
    tag: "Méthode",
    title:
      "Ce qu'un assistant devrait retenir de vous — et tout ce qu'il ne devrait pas",
    excerpt:
      "On a laissé douze personnes utiliser un assistant à mémoire pendant six semaines. Le problème n'est jamais qu'il oublie : c'est qu'il retient les mauvaises choses.",
    meta: "28 août 2026 · Camille Moreau · 12 min",
    author: "Camille Moreau",
    date: "28 août 2026",
    readingTime: "12 min de lecture",
    featured: true,
  },
  {
    slug: "trois-notes-suffisent",
    tag: "Méthode",
    title: "Trois notes suffisent le plus souvent",
    excerpt:
      "Au-delà d'une poignée de faits durables, la mémoire d'un assistant devient du bruit qui dilue la question posée. Petite démonstration chiffrée.",
    meta: "24 août 2026 · 6 min",
    author: "Camille Moreau",
    date: "24 août 2026",
    readingTime: "6 min de lecture",
  },
  {
    slug: "pourquoi-il-ne-dit-jamais-je-me-souviens",
    tag: "Coulisses",
    title: "Pourquoi PinAI ne dit jamais « je me souviens que »",
    excerpt:
      "Un assistant qui annonce ce qu'il a retenu passe son temps à se justifier au lieu de répondre. Le naturel s'obtient par une consigne, pas par un réglage.",
    meta: "12 août 2026 · 9 min",
    author: "Camille Moreau",
    date: "12 août 2026",
    readingTime: "9 min de lecture",
  },
  {
    slug: "reflexion-approfondie-mode-demploi",
    tag: "Produit",
    title: "La réflexion approfondie, mode d'emploi",
    excerpt:
      "Quand elle vaut les quelques secondes d'attente, et quand la réponse immédiate suffit largement.",
    meta: "30 juillet 2026 · 4 min",
    author: "Camille Moreau",
    date: "30 juillet 2026",
    readingTime: "4 min de lecture",
  },
  {
    slug: "ce-que-nous-ne-faisons-pas",
    tag: "Confidentialité",
    title: "Ce que nous ne faisons pas de vos conversations",
    excerpt:
      "Pas d'entraînement, pas de revente, suppression avec le compte. Le détail des flux de données, prestataire par prestataire.",
    meta: "18 juillet 2026 · 7 min",
    author: "Camille Moreau",
    date: "18 juillet 2026",
    readingTime: "7 min de lecture",
  },
  {
    slug: "trois-mois-avec-200-testeurs",
    tag: "Retours",
    title: "Trois mois avec 200 testeurs",
    excerpt:
      "Ce qu'ils ont demandé, ce qu'on a refusé de faire, et les deux fonctions qu'on n'avait pas vues venir.",
    meta: "2 juillet 2026 · 11 min",
    author: "Camille Moreau",
    date: "2 juillet 2026",
    readingTime: "11 min de lecture",
  },
  {
    slug: "choisir-un-beige",
    tag: "Coulisses",
    title: "Choisir un beige",
    excerpt:
      "Une note courte sur la couleur de fond de l'app et les six mois qu'il a fallu pour s'arrêter dessus.",
    meta: "21 juin 2026 · 3 min",
    author: "Camille Moreau",
    date: "21 juin 2026",
    readingTime: "3 min de lecture",
  },
];

export const TAGS = [
  "Tous",
  "Produit",
  "Méthode",
  "Coulisses",
  "Confidentialité",
  "Retours",
];

/** Chapô affiché en gros sous l'image d'ouverture. */
export const ARTICLE_LEAD =
  "On a suivi douze personnes pendant six semaines, avec un assistant qui retenait ce qu'elles lui disaient. Le problème n'a jamais été l'oubli.";

/** Corps de démonstration, commun à tous les billets pour l'instant. */
export const ARTICLE_BODY: [BlockKind, string][] = [
  ["h", "Retenir trop est pire que ne rien retenir"],
  [
    "p",
    "Nos douze participants ont produit en moyenne quarante et une notes de mémoire en six semaines. Passé la trentième, la moitié d'entre eux ont trouvé les réponses « moins pertinentes qu'au début » — alors que le modèle, lui, n'avait pas changé.",
  ],
  [
    "p",
    "L'explication tient en une phrase : chaque note consomme de l'attention. Un assistant à qui l'on rappelle quarante faits avant chaque question répond à la moyenne de ces quarante faits, pas à la question posée.",
  ],
  ["h", "Un fait durable n'est pas un fait récent"],
  [
    "p",
    "La tentation est de retenir ce qui vient d'être dit. C'est l'inverse qu'il faut faire : « je suis pressé aujourd'hui » ne vaut rien la semaine suivante, tandis que « je travaille en français et je préfère les réponses courtes » vaut des mois.",
  ],
  [
    "quote",
    "« Il avait retenu que je préparais une présentation. Trois semaines plus tard, il me parlait encore de slides. »",
  ],
  [
    "p",
    "PinAI n'enregistre donc qu'une chose : ce qui a des chances d'être encore vrai dans un mois. Préférences de forme, contexte professionnel, contraintes explicites. Le reste appartient à la conversation en cours, et y reste.",
  ],
  ["h", "La liste doit être lisible, et corrigeable"],
  [
    "p",
    "Nous craignions que le panneau « Mémoire » soit une curiosité qu'on ouvre une fois. Neuf participants sur douze y sont revenus, et sept ont corrigé au moins une note eux-mêmes — le plus souvent pour préciser, rarement pour supprimer.",
  ],
  [
    "p",
    "C'est l'argument qui a emporté la décision de tout afficher en clair, en toutes lettres, plutôt que de résumer. Une mémoire qu'on peut relire est une mémoire qu'on accepte.",
  ],
];

export const ARTICLE_TOC = [
  "Retenir trop est pire",
  "Durable, pas récent",
  "Une liste corrigeable",
  "Méthodologie",
];

export function getPost(slug: string) {
  return POSTS.find((p) => p.slug === slug);
}

export function otherPosts(slug: string, count = 3) {
  return POSTS.filter((p) => p.slug !== slug).slice(0, count);
}
