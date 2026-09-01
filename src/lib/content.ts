/**
 * Contenu éditorial du blog, repris des maquettes.
 *
 * Les maquettes ne fournissent qu'un seul corps d'article (celui de l'article
 * à la une). Les six autres billets réutilisent ce corps de démonstration en
 * attendant du vrai contenu : seuls le titre, le tag et la date changent.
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
    slug: "ranger-nest-pas-trier",
    tag: "Méthode",
    title:
      "Ranger n'est pas trier : ce que l'IA change vraiment à un tableau de 400 pins",
    excerpt:
      "On a suivi douze utilisateurs pendant six semaines. Le gain de temps n'est pas là où on l'attendait — il vient du moment où l'on cherche, pas de celui où l'on range.",
    meta: "28 août 2026 · Camille Moreau · 12 min",
    author: "Camille Moreau",
    date: "28 août 2026",
    readingTime: "12 min de lecture",
    featured: true,
  },
  {
    slug: "cinq-groupes-maximum",
    tag: "Méthode",
    title: "Cinq groupes maximum, et pourquoi",
    excerpt:
      "Au-delà de cinq thèmes, un tableau devient plus long à parcourir qu'avant le regroupement. Petite démonstration chiffrée.",
    meta: "24 août 2026 · 6 min",
    author: "Camille Moreau",
    date: "24 août 2026",
    readingTime: "6 min de lecture",
  },
  {
    slug: "lire-une-image-de-pin",
    tag: "Coulisses",
    title: "Comment PinAI lit une image de pin",
    excerpt:
      "Légende, texte incrusté, couleurs dominantes : l'ordre dans lequel on regarde compte plus que le modèle utilisé.",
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
      "Quand elle vaut les huit secondes d'attente, et quand la réponse rapide suffit largement.",
    meta: "30 juillet 2026 · 4 min",
    author: "Camille Moreau",
    date: "30 juillet 2026",
    readingTime: "4 min de lecture",
  },
  {
    slug: "ce-que-nous-ne-faisons-pas",
    tag: "Confidentialité",
    title: "Ce que nous ne faisons pas de vos pins",
    excerpt:
      "Pas d'entraînement, pas de revente, suppression à la déconnexion. Le détail des flux de données.",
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
  "On a suivi douze utilisateurs pendant six semaines, avec des tableaux de 80 à 900 pins. Le gain de temps n'est pas là où on l'attendait.";

/** Corps de démonstration, commun à tous les billets pour l'instant. */
export const ARTICLE_BODY: [BlockKind, string][] = [
  ["h", "Le tri prend du temps, la recherche en prend plus"],
  [
    "p",
    "Les douze participants passaient en moyenne onze minutes par semaine à réorganiser leurs tableaux, et trente-quatre minutes à y chercher un pin précis. La deuxième activité est celle qui les agaçait, mais c'est la première qu'ils citaient spontanément quand on leur demandait ce qui leur coûtait du temps.",
  ],
  [
    "p",
    "En regroupant automatiquement les pins par thème, on a réduit le temps de rangement de moitié. Le temps de recherche, lui, a baissé de 70 %. Ce n'est pas le rangement qui compte, c'est ce qu'il permet ensuite.",
  ],
  ["h", "Un découpage utile tient en cinq groupes"],
  [
    "p",
    "Nous avons testé des découpages en trois, cinq, huit et douze groupes sur les mêmes tableaux. Au-delà de cinq, les participants relisaient les titres de groupes comme ils relisaient les pins : le regroupement cessait d'être un raccourci pour devenir une deuxième liste à parcourir.",
  ],
  [
    "quote",
    "« Douze catégories, c'est comme si on m'avait rendu mon tableau en plus petit. »",
  ],
  [
    "p",
    "PinAI propose donc trois à cinq groupes par défaut, quelle que soit la taille du tableau, et laisse subdiviser à la demande. Sur un tableau de 900 pins, la subdivision est demandée dans un cas sur trois seulement.",
  ],
  ["h", "La validation manuelle n'est pas une friction"],
  [
    "p",
    "Nous craignions que l'écran de prévisualisation soit perçu comme une étape de trop. C'est l'inverse : les participants l'ont décrit comme le moment où ils comprennent la logique proposée, et neuf sur douze ont modifié au moins un titre de groupe avant d'appliquer.",
  ],
  [
    "p",
    "Nous avons donc renoncé à l'application automatique, y compris comme option. Une proposition qu'on relit vaut mieux qu'un rangement qu'on subit.",
  ],
];

export const ARTICLE_TOC = [
  "Le tri prend du temps",
  "Cinq groupes maximum",
  "La validation manuelle",
  "Méthodologie",
];

export function getPost(slug: string) {
  return POSTS.find((p) => p.slug === slug);
}

export function otherPosts(slug: string, count = 3) {
  return POSTS.filter((p) => p.slug !== slug).slice(0, count);
}
