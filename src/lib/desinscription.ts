import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { appUrl } from "@/lib/app-url";

/**
 * Lien de désinscription des annonces.
 *
 * La LCD impose qu'un envoi groupé porte un moyen de refuser la suite, et
 * qu'il fonctionne sans effort : demander à quelqu'un de se connecter pour
 * cesser de recevoir des e-mails, c'est lui demander un effort.
 *
 * La signature est un HMAC de l'identifiant du compte avec le secret
 * d'authentification. Rien n'est stocké : pas de table de jetons qui gonfle à
 * chaque envoi, et le lien reste valable tant que le secret ne change pas.
 * Il ne donne accès à rien d'autre qu'à couper les annonces de ce compte.
 */
function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET manquant : lien de désinscription impossible.");
  return s;
}

export function signerDesinscription(userId: string): string {
  return createHmac("sha256", secret()).update(userId).digest("base64url");
}

export function verifierDesinscription(userId: string, signature: string) {
  const attendue = Buffer.from(signerDesinscription(userId));
  const fournie = Buffer.from(signature);
  // Comparaison à durée constante : sans elle, le temps de réponse renseigne
  // sur le nombre de caractères devinés.
  return (
    attendue.length === fournie.length && timingSafeEqual(attendue, fournie)
  );
}

export function lienDesinscription(userId: string): string {
  const params = new URLSearchParams({
    u: userId,
    s: signerDesinscription(userId),
  });
  return `${appUrl()}/desinscription?${params}`;
}
