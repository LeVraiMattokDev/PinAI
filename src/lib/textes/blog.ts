import { textes } from "@/lib/textes";

/**
 * L'habillage du blog. Les articles, eux, restent en français : en anglais,
 * une ligne le dit plutôt que de laisser le lecteur le découvrir au premier
 * paragraphe.
 */
export const T_BLOG = textes(
  {
    metaTitre: "Blog",
    metaDescription:
      "Notes sur la conversation, la mémoire et la construction de PinAI, par l'équipe de PinStudio.",
    surtitre: "Blog",
    titre: "Notes sur l'organisation des idées",
    intro: "Ce que nous apprenons en construisant PinAI : méthode, choix techniques, retours d'utilisateurs.",
    noteLangue: "",
    noteArticle: "",
    tous: "Tous",
    aLaUne: (tag: string) => `À la une · ${tag}`,
    lettreTitre: "Une note par mois, pas plus",
    lettreTexte:
      "Les nouveautés du produit et un article de fond. Écrivez-nous pour vous inscrire, ou pour vous désinscrire.",
    nousEcrire: "Nous écrire",
    introuvable: "Article introuvable",
    accueil: "Accueil",
    tousLesArticles: "← Tous les articles",
    partager: "Partager",
    sommaire: "Sommaire",
    aLireEnsuite: "À lire ensuite",
    brouillon: "Brouillon",
  },
  {
    metaTitre: "Blog",
    metaDescription:
      "Notes on conversation, memory and how PinAI is built, by the PinStudio team. Articles are in French.",
    surtitre: "Blog",
    titre: "Notes on organising ideas",
    intro: "What we learn building PinAI: method, technical choices, user feedback.",
    noteLangue: "Articles are written in French.",
    noteArticle: "This article is in French.",
    tous: "All",
    aLaUne: (tag) => `Featured · ${tag}`,
    lettreTitre: "One email a month, no more",
    lettreTexte: "Product news and one in-depth article. Write to us to sign up, or to unsubscribe.",
    nousEcrire: "Write to us",
    introuvable: "Article not found",
    accueil: "Home",
    tousLesArticles: "← All articles",
    partager: "Share",
    sommaire: "Contents",
    aLireEnsuite: "Read next",
    brouillon: "Draft",
  },
);
