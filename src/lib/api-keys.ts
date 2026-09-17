import "server-only";

import { randomBytes } from "node:crypto";
import type { UsageSource } from "@/generated/prisma/client";
import { hashSecret, type ApiScope } from "@/lib/api-key-rules";
import { prisma } from "@/lib/prisma";

export { API_SCOPES, bearerKey, type ApiScope, validScopes } from "@/lib/api-key-rules";

/**
 * `usageSource` décide de la bourse, pas d'une permission.
 *
 * Une clé d'intégration se paie aux crédits prépayés ; une clé destinée à
 * PinCode consomme le forfait, parce que PinCode est vendu avec l'abonnement
 * et qu'une clé ne doit pas changer ce marché selon la façon dont le poste
 * s'authentifie. Même mécanique que `usageSource` sur une application OAuth.
 */
export async function createApiKey(userId: string, name: string, scopes: ApiScope[], usageSource: UsageSource = "API") {
  // 256 bits aléatoires. L'empreinte seule est conservée ; la clé complète ne
  // peut donc être affichée qu'au moment de cette création.
  const secret = `pinai_${randomBytes(32).toString("base64url")}`;
  const prefix = secret.slice(0, 15);
  const record = await prisma.apiKey.create({
    data: { userId, name: name.trim(), prefix, keyHash: hashSecret(secret), scopes, usageSource },
    select: { id: true, name: true, prefix: true, scopes: true, usageSource: true, createdAt: true },
  });
  return { record, secret };
}

export async function authenticateApiKey(value: string | null) {
  if (!value?.startsWith("pinai_")) return null;
  const key = await prisma.apiKey.findUnique({
    where: { keyHash: hashSecret(value) },
    // La suspension d'un compte doit couper ce qui coûte de l'argent : sans
    // `blocked`, la clé restait le seul credential à survivre à la sanction,
    // là où les chemins OAuth et web la respectent déjà.
    select: { id: true, userId: true, scopes: true, usageSource: true, revokedAt: true, user: { select: { blocked: true } } },
  });
  if (!key || key.revokedAt || key.user.blocked) return null;
  await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  return { id: key.id, userId: key.userId, scopes: key.scopes, source: key.usageSource, revokedAt: key.revokedAt };
}
