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

export function lireDictee(corps: unknown): Dictee | { erreur: string } {
  const c = corps as { audio?: unknown; format?: unknown } | null;
  if (!c || typeof c.audio !== "string" || c.audio.length === 0) return { erreur: "Aucun son reçu." };
  if (c.format !== "wav") return { erreur: "Format audio non pris en charge." };
  if (c.audio.length > BASE64_MAX) return { erreur: "Dictée trop longue : deux minutes au plus." };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(c.audio)) return { erreur: "Son illisible." };
  return { audio: c.audio, format: "wav" };
}
