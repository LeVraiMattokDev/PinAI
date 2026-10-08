/**
 * Ce qu'une dictée peut envoyer au serveur.
 *
 * Le navigateur convertit l'enregistrement en WAV 16 kHz mono avant l'envoi :
 * Chrome enregistre en WebM, Safari en MP4, et les fournisseurs de
 * transcription n'acceptent pas tous les mêmes formats. Le WAV, eux tous.
 */

/** Deux minutes par dictée : au-delà, mieux vaut écrire ou joindre un fichier. */
export const DUREE_MAX_S = 120;

/** 16 000 échantillons de 2 octets par seconde, plus l'en-tête, en base64. */
const OCTETS_PAR_SECONDE = 16_000 * 2;
export const BASE64_MAX = Math.ceil(((DUREE_MAX_S + 2) * OCTETS_PAR_SECONDE + 44) / 3) * 4;

export type Dictee = { audio: string; format: "wav" };

/**
 * Les phrases que Whisper invente sur du silence.
 *
 * Il a appris sur des sous-titres de télévision : sans parole, il complète
 * par leurs génériques. Essayé sur la CT126, une seconde de silence est
 * revenue en « Sous-titrage Société Radio-Canada ». Une transcription qui
 * n'est que cela n'est pas une dictée.
 */
const FANTOMES = [
  /^sous-titr(age|es)\b.*(radio-canada|amara|st'? ?501|communaut)/i,
  /^merci d'avoir regardé/i,
  /^abonnez-vous/i,
];

export function nettoyerTranscription(texte: string): string {
  const t = texte.trim();
  const sansPoint = t.replace(/[.!…\s]+$/u, "");
  return FANTOMES.some((motif) => motif.test(sansPoint)) ? "" : t;
}

/** Ce qui cloche dans une dictée ; la route le dit dans la langue de la visite. */
export type ErreurDictee = "vide" | "format" | "longue" | "illisible";

export function lireDictee(corps: unknown): Dictee | { erreur: ErreurDictee } {
  const c = corps as { audio?: unknown; format?: unknown } | null;
  if (!c || typeof c.audio !== "string" || c.audio.length === 0) return { erreur: "vide" };
  if (c.format !== "wav") return { erreur: "format" };
  if (c.audio.length > BASE64_MAX) return { erreur: "longue" };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(c.audio)) return { erreur: "illisible" };
  return { audio: c.audio, format: "wav" };
}
