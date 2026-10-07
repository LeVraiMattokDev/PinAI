import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * La double authentification par application (TOTP, RFC 6238).
 *
 * Écrit ici plutôt que pris dans une bibliothèque : une quarantaine de
 * lignes, testées contre les vecteurs de la RFC, et une dépendance de moins
 * sur le chemin de la connexion. Codes à 6 chiffres, pas de 30 secondes,
 * SHA-1 : le réglage que toutes les applications (Google Authenticator,
 * 1Password, Aegis) attendent par défaut.
 */

export const PAS_S = 30;
export const CHIFFRES = 6;
/** Un pas de tolérance de chaque côté : une horloge de téléphone un peu décalée. */
export const FENETRE = 1;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(octets: Buffer): string {
  let bits = 0;
  let valeur = 0;
  let sortie = "";
  for (const o of octets) {
    valeur = (valeur << 8) | o;
    bits += 8;
    while (bits >= 5) {
      sortie += ALPHABET[(valeur >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}

export function depuisBase32(texte: string): Buffer {
  const propre = texte.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let valeur = 0;
  const octets: number[] = [];
  for (const ch of propre) {
    valeur = (valeur << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      octets.push((valeur >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(octets);
}

export function nouveauSecret(): string {
  return base32(randomBytes(20));
}

export function pasA(maintenantMs: number): number {
  return Math.floor(maintenantMs / 1000 / PAS_S);
}

export function codeAuPas(secret: Buffer, pas: number, chiffres = CHIFFRES): string {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const h = createHmac("sha1", secret).update(compteur).digest();
  const decalage = h[h.length - 1] & 0x0f;
  const binaire = ((h[decalage] & 0x7f) << 24) | (h[decalage + 1] << 16) | (h[decalage + 2] << 8) | h[decalage + 3];
  return String(binaire % 10 ** chiffres).padStart(chiffres, "0");
}

/**
 * Vérifie un code. `dernierPas` est le pas du dernier code accepté : un
 * code déjà servi est refusé, même encore valable, sans quoi un code lu
 * par-dessus l'épaule resterait bon trente secondes de plus.
 */
export function verifierCode(
  secretBase32: string,
  code: string,
  maintenantMs: number,
  dernierPas: number | null,
): { ok: true; pas: number } | { ok: false } {
  const propre = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(propre)) return { ok: false };
  const secret = depuisBase32(secretBase32);
  const actuel = pasA(maintenantMs);
  for (let d = -FENETRE; d <= FENETRE; d++) {
    const pas = actuel + d;
    if (dernierPas !== null && pas <= dernierPas) continue;
    const attendu = Buffer.from(codeAuPas(secret, pas));
    if (timingSafeEqual(attendu, Buffer.from(propre))) return { ok: true, pas };
  }
  return { ok: false };
}

/** Ce que l'application lit dans le QR code. */
export function uriOtpauth(secretBase32: string, compte: string): string {
  const etiquette = encodeURIComponent(`PinAI:${compte}`);
  return `otpauth://totp/${etiquette}?secret=${secretBase32}&issuer=PinAI&algorithm=SHA1&digits=${CHIFFRES}&period=${PAS_S}`;
}

/* ─── Codes de secours ──────────────────────────────────────────────── */

/** Huit codes de dix caractères, lisibles : sans 0/O ni 1/I. */
export function nouveauxCodesSecours(n = 8): string[] {
  const lisible = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from({ length: n }, () => {
    const o = randomBytes(10);
    const brut = [...o].map((v) => lisible[v % lisible.length]).join("");
    return `${brut.slice(0, 5)}-${brut.slice(5)}`;
  });
}

/** Seule l'empreinte est gardée en base : un code de secours vaut un mot de passe. */
export function empreinteCodeSecours(code: string): string {
  return createHash("sha256").update(code.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");
}

/** Retire le code utilisé de la liste, ou dit qu'il n'y était pas. */
export function utiliserCodeSecours(empreintes: string[], code: string): string[] | null {
  const e = empreinteCodeSecours(code);
  const i = empreintes.indexOf(e);
  if (i < 0) return null;
  return [...empreintes.slice(0, i), ...empreintes.slice(i + 1)];
}
