import { textes } from "@/lib/textes";

/**
 * L'habillage du catalogue des assistants. Les noms, accroches et
 * descriptions viennent de la table `personas` et ne sont pas traduits ici.
 */
export const T_ASSISTANTS = textes(
  {
    metaTitre: "Assistants",
    metaDescription: "Les assistants de PinAI : ce que fait chacun, et comment choisir.",
    aucun: "Aucun assistant public pour l'instant.",
    parDefaut: "Par défaut",
    descriptionVide: "Assistant de conversation.",
    forfaits: (liste: string) => `Forfaits ${liste}`,
    consommation: "Consommation",
    illustration: "Le sélecteur d'assistant dans la conversation",
  },
  {
    metaTitre: "Assistants",
    metaDescription: "PinAI's assistants: what each one does, and how to choose.",
    aucun: "No public assistants yet.",
    parDefaut: "Default",
    descriptionVide: "Conversation assistant.",
    forfaits: (liste) => `Plans: ${liste}`,
    consommation: "Usage",
    illustration: "The assistant picker in a conversation",
  },
);
