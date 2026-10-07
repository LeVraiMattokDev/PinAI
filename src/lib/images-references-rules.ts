/**
 * Images de référence : avant de dessiner un sujet précis, l'assistant
 * cherche à quoi il ressemble et joint ce qu'il trouve au modèle d'image.
 *
 * Deux temps, pour que la recherche web ne se paie que lorsqu'elle sert :
 * une décision brève sans recherche, puis la recherche elle-même.
 */
import { isIP } from "node:net";

/** Au-delà, les modèles d'image diluent les références plus qu'ils ne s'en servent. */
export const MAX_REFERENCES = 3;
/** Une photo de référence n'a pas besoin de plus ; au-delà, c'est un fichier brut. */
export const MAX_OCTETS_REFERENCE = 5 * 1024 * 1024;
export const TYPES_REFERENCE = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export function consigneDecision(demande: string): string {
  return [
    "Une personne demande une image. Décide s'il faut chercher des images de référence avant de la dessiner.",
    "Il en faut quand la demande nomme un sujet précis dont l'apparence compte : un personnage, une personne, un lieu, un monument, un produit, un logo, une œuvre.",
    "Il n'en faut pas pour un sujet générique (« un chat sur un toit », « un paysage de montagne »).",
    'Réponds uniquement en JSON : {"reference": true|false, "recherche": "ce qu\'il faut chercher, en quelques mots"}.',
    "",
    `Demande : ${demande}`,
  ].join("\n");
}

export function consigneRecherche(demande: string, recherche: string): string {
  return [
    `Cherche à quoi ressemble : ${recherche}.`,
    "Puis réponds uniquement en JSON :",
    '{"prompt": "la demande réécrite pour un modèle d\'image, en décrivant précisément l\'apparence du sujet d\'après ta recherche", "images": ["liens directs vers des fichiers image du sujet"]}',
    "Les liens doivent pointer vers le fichier image lui-même (.jpg, .png, .webp — par exemple upload.wikimedia.org), pas vers une page. N'en invente aucun ; mieux vaut une liste vide.",
    "Garde la langue, le style et les intentions de la demande d'origine.",
    "",
    `Demande d'origine : ${demande}`,
  ].join("\n");
}

export function lireDecision(brut: unknown): { reference: boolean; recherche: string | null } {
  const o = brut && typeof brut === "object" ? (brut as Record<string, unknown>) : {};
  const recherche = typeof o.recherche === "string" ? o.recherche.trim().slice(0, 200) : "";
  return o.reference === true && recherche ? { reference: true, recherche } : { reference: false, recherche: null };
}

export function lireRecherche(brut: unknown, demande: string): { prompt: string; images: string[] } {
  const o = brut && typeof brut === "object" ? (brut as Record<string, unknown>) : {};
  const prompt = typeof o.prompt === "string" && o.prompt.trim() ? o.prompt.trim().slice(0, 4000) : demande;
  const liste = Array.isArray(o.images) ? o.images : [];
  const images = [...new Set(liste.filter((u): u is string => typeof u === "string").map((u) => u.trim()))]
    .filter(urlAcceptable)
    .slice(0, MAX_REFERENCES);
  return { prompt, images };
}

/**
 * Une adresse que le serveur accepte d'aller chercher. Les liens viennent
 * d'un modèle qui a lu le web : rien n'empêche une page de lui souffler une
 * adresse interne. Le nom d'hôte est revérifié à la connexion, une fois
 * résolu (voir adressePrivee).
 */
export function urlAcceptable(url: string): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  const hote = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!hote.includes(".") && isIP(hote) === 0) return false;
  if (hote === "localhost" || hote.endsWith(".localhost") || hote.endsWith(".local") || hote.endsWith(".internal")) return false;
  if (isIP(hote) !== 0 && adressePrivee(hote)) return false;
  return true;
}

/** Bouclage, réseau privé, lien local, CGNAT, multicast : tout ce qui n'est pas Internet. */
export function adressePrivee(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 198 && (b === 18 || b === 19));
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    const mappe = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mappe) return adressePrivee(mappe[1]);
    // `URL` réécrit ::ffff:192.168.1.1 en ::ffff:c0a8:101.
    const hexa = x.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexa) {
      const [h, l] = [parseInt(hexa[1], 16), parseInt(hexa[2], 16)];
      return adressePrivee(`${h >> 8}.${h & 255}.${l >> 8}.${l & 255}`);
    }
    return x === "::" || x === "::1" || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || x.startsWith("ff");
  }
  return true;
}

export function typeReference(contentType: string | null): string | null {
  const t = (contentType ?? "").split(";")[0].trim().toLowerCase();
  return TYPES_REFERENCE.includes(t) ? t : null;
}
