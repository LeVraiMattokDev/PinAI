import { textes } from "@/lib/textes";

/** Les refus communs à toutes les routes de PinBot (lib/pinbot/garde.ts). */
export const T_GARDE = textes(
  {
    nonConnecte: "Non connecté.",
    horsForfait: "PinBot n'est pas compris dans votre forfait.",
    adresseNonConfirmee:
      "Confirmez votre adresse e-mail pour confier une tâche à PinBot. Le lien est dans votre boîte, et se redemande depuis vos paramètres.",
  },
  {
    nonConnecte: "Not signed in.",
    horsForfait: "PinBot isn't included in your plan.",
    adresseNonConfirmee:
      "Confirm your email address to give PinBot a task. The link is in your inbox, and you can ask for a new one in your settings.",
  },
);
