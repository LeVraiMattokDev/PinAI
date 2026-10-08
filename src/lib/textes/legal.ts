import { textes } from "@/lib/textes";

/** L'habillage de la page légale ; les documents eux-mêmes sont dans legal.ts et legal-en.ts. */
export const T_LEGAL = textes(
  {
    metaTitre: "Informations légales",
    metaDescription:
      "Mentions légales, conditions d'utilisation et politique de confidentialité de PinAI, édité par l'association PinStudio.",
    surtitre: "Informations légales",
    aucunDocument: "Aucun document publié.",
    miseAJour: (date: string) => `Dernière mise à jour : ${date}`,
    questionAvant: "Une question sur ce document ? Écrivez à ",
    questionApres: ". Nous répondons sous cinq jours ouvrés.",
    surCettePage: "Sur cette page",
  },
  {
    metaTitre: "Legal information",
    metaDescription:
      "Legal notice, terms of use and privacy policy for PinAI, published by the PinStudio association.",
    surtitre: "Legal information",
    aucunDocument: "No documents published.",
    miseAJour: (date) => `Last updated: ${date}`,
    questionAvant: "A question about this document? Write to ",
    questionApres: ". We reply within five working days.",
    surCettePage: "On this page",
  },
);
