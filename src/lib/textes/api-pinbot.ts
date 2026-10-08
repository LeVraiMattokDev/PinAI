import { textes } from "@/lib/textes";

/**
 * Les erreurs des routes `/api/pinbot/*`, affichées telles quelles par
 * l'écran PinBot. Les routes seulement : le worker tourne hors de Next et
 * n'a pas de requête dont lire la langue.
 */
export const T_API_PINBOT = textes(
  {
    reglagesInvalides: "Réglages invalides.",
    assistantIndisponible: "Cet assistant n'est pas disponible avec votre forfait.",
    decisionInvalide: "Décision invalide.",
    accordClos: "Cette demande n'attend plus de réponse.",
    pasDOrdinateur: "Pas d'ordinateur avec ce forfait.",
    aucunFichier: "Aucun fichier.",
    fichierTropLourd: "Fichier trop lourd (4 Mo au plus).",
    messageInvalide: "Message vide ou trop long.",
    budgetAtteint: "Votre budget de la semaine est atteint.",
    noteInvalide: "Note invalide.",
    noteIntrouvable: "Note introuvable.",
    actionInconnue: "Action inconnue.",
    routineIncomplete: "Routine incomplète.",
    requeteInvalide: "Requête invalide.",
    routineIntrouvable: "Routine introuvable.",
    routinePassee: "Cette routine unique est déjà passée.",
    tacheFinie: "Cette tâche n'est plus en cours.",
  },
  {
    reglagesInvalides: "Invalid settings.",
    assistantIndisponible: "This assistant isn't available on your plan.",
    decisionInvalide: "Invalid decision.",
    accordClos: "This request is no longer waiting for an answer.",
    pasDOrdinateur: "No computer on this plan.",
    aucunFichier: "No file.",
    fichierTropLourd: "File too large (4 MB max).",
    messageInvalide: "Message empty or too long.",
    budgetAtteint: "You've reached your budget for the week.",
    noteInvalide: "Invalid note.",
    noteIntrouvable: "Note not found.",
    actionInconnue: "Unknown action.",
    routineIncomplete: "Incomplete routine.",
    requeteInvalide: "Invalid request.",
    routineIntrouvable: "Routine not found.",
    routinePassee: "This one-off routine has already run.",
    tacheFinie: "This task is no longer running.",
  }
);
