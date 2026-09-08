/**
 * Garde-fous déterministes pour les notes écrites automatiquement par l'IA.
 *
 * Le prompt reste le premier filtre, mais une mauvaise balise ne doit pas
 * encombrer la mémoire simplement parce qu'un modèle a été trop zélé. Ces
 * règles privilégient l'absence de note à une note provisoire ou bavarde.
 */

const MAX_NOTE_LENGTH = 240;

const EPHEMERAL = [
  /\b(?:bonjour|bonsoir|salut)\b/i,
  /\b(?:demande|a demandé|questionne|a posé|souhaite savoir|cherche|essaie)\b/i,
  /\b(?:cette conversation|ce message|cette réponse|la réponse|cet échange)\b/i,
  /\b(?:aujourd'hui|hier|demain|ce matin|ce soir|maintenant|en ce moment)\b/i,
  /\b(?:vient de|doit|prévoit de|va )\b/i,
  /\b(?:le modèle|l'assistant)\b/i,
];

const IMPRESSION = [
  /\b(?:sympathique|curieux|intéressant|intéressé|content|satisfait|motivé|intelligent)\b/i,
  /\b(?:semble|paraît|a l'air)\b/i,
];

const DURABLE_FACT = /\b(?:s'appelle|habite|vit|travaille|étudie|dirige|gère|développe|utilise|code|parle|préfère|aime|n'aime pas|déteste|possède|joue|est)\b/i;

/**
 * Renvoie une note automatique prête à stocker, ou null lorsqu'elle décrit
 * seulement l'échange en cours. Les notes ajoutées manuellement restent sous
 * le contrôle de leur auteur et ne passent pas par ce filtre.
 */
export function automaticMemoryCandidate(content: string): string | null {
  const clean = content.replace(/\s+/g, " ").trim();
  if (clean.length < 8 || clean.length > MAX_NOTE_LENGTH) return null;
  if (clean.includes("<") || clean.includes(">") || /[?]/.test(clean)) return null;
  if (EPHEMERAL.some((pattern) => pattern.test(clean))) return null;
  if (IMPRESSION.some((pattern) => pattern.test(clean))) return null;
  if (!DURABLE_FACT.test(clean)) return null;
  return clean;
}

/**
 * Hors demande explicite, une seule note suffit : plusieurs balises dans une
 * même réponse sont presque toujours un signe que le modèle résume la
 * conversation plutôt qu'il ne retient un fait. L'utilisateur peut toutefois
 * demander de retenir plusieurs éléments d'un coup.
 */
export function automaticMemoryLimit(userMessage: string): number {
  return /\b(?:retiens|retenir|mémorise|mémoriser|souviens|souvenir|mémoire|remember)\b/i.test(
    userMessage,
  )
    ? 3
    : 1;
}
