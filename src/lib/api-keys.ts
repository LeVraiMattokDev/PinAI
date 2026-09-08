import "server-only";

import { randomBytes } from "node:crypto";
import { hashSecret, type ApiScope } from "@/lib/api-key-rules";
import { prisma } from "@/lib/prisma";

export { API_SCOPES, bearerKey, type ApiScope, validScopes } from "@/lib/api-key-rules";

export async function createApiKey(userId: string, name: string, scopes: ApiScope[]) {
  // 256 bits aléatoires. L'empreinte seule est conservée ; la clé complète ne
  // peut donc être affichée qu'au moment de cette création.
  const secret = `pinai_${randomBytes(32).toString("base64url")}`;
  const prefix = secret.slice(0, 15);
  const record = await prisma.apiKey.create({
    data: { userId, name: name.trim(), prefix, keyHash: hashSecret(secret), scopes },
    select: { id: true, name: true, prefix: true, scopes: true, createdAt: true },
  });
  return { record, secret };
}

export async function authenticateApiKey(value: string | null) {
  if (!value?.startsWith("pinai_")) return null;
  const key = await prisma.apiKey.findUnique({
    where: { keyHash: hashSecret(value) },
    select: { id: true, userId: true, scopes: true, revokedAt: true },
  });
  if (!key || key.revokedAt) return null;
  await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  return key;
}
