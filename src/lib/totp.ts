import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

/**
 * Le secret TOTP chiffré en base (AES-256-GCM). Une copie de la base, ou une
 * sauvegarde égarée, ne suffit donc pas à fabriquer des codes : il faut
 * aussi AUTH_SECRET, dont la clé est dérivée — et non reprise telle quelle,
 * pour que rien ne relie ce chiffrement à la signature des sessions.
 */
function cle(): Buffer {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET manquant : double authentification impossible.");
  return createHmac("sha256", s).update("pinai-totp").digest();
}

export function chiffrerSecret(secret: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(), iv);
  const corps = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), corps].map((b) => b.toString("base64url")).join(".");
}

export function dechiffrerSecret(scelle: string): string {
  const [iv, tag, corps] = scelle.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", cle(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(corps), d.final()]).toString("utf8");
}
