import { textes } from "@/lib/textes";

/**
 * Les erreurs des routes que la console appelle (clés, crédits), affichées
 * telles quelles à l'écran. Celles de `/api/v1/*` n'en font pas partie : elles
 * sont le contrat public de l'API et ne changent pas de langue.
 */
export const T_API_CONSOLE = textes(
  {
    nonConnecte: "Non connecté.",
    cleInvalide: "Clé API invalide.",
    forfaitPayant: "Les clés API sont disponibles avec un forfait payant.",
    cleIntrouvable: "Clé introuvable ou déjà révoquée.",
    paiementNonConfigure: "Le paiement n'est pas configuré.",
    montantInvalide: "Montant de recharge invalide.",
    paiementEchec: "La page de paiement n'a pas pu être ouverte. Réessayez dans un instant.",
    // La page de paiement Stripe suit la langue du site : le libellé du
    // produit et la langue de Stripe vont ensemble.
    produitNom: "Crédits API PinAI",
    produitDescription: "Crédits prépayés, sans date d'expiration.",
    localeStripe: "fr" as "fr" | "en-GB",
  },
  {
    nonConnecte: "Not signed in.",
    cleInvalide: "Invalid API key.",
    forfaitPayant: "API keys are available on a paid plan.",
    cleIntrouvable: "Key not found or already revoked.",
    paiementNonConfigure: "Payments aren't set up.",
    montantInvalide: "Invalid top-up amount.",
    paiementEchec: "The payment page couldn't be opened. Try again in a moment.",
    produitNom: "PinAI API credits",
    produitDescription: "Prepaid credits that never expire.",
    localeStripe: "en-GB",
  }
);
