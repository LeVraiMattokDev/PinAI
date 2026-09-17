import "server-only";

import type { UsageSource } from "@/generated/prisma/client";
import { authenticateApiKey, bearerKey } from "@/lib/api-keys";
import { authenticateOAuthAccessToken } from "@/lib/oauth";

export type ApiPrincipal = {
  id: string;
  userId: string;
  scopes: string[];
  source: UsageSource;
  kind: "api-key" | "oauth";
};

/** Authentification commune à toutes les routes publiques PinAI. */
export async function authenticateApiPrincipal(request: Request): Promise<ApiPrincipal | null> {
  const value = bearerKey(request);
  const oauth = await authenticateOAuthAccessToken(value);
  if (oauth) return { ...oauth, kind: "oauth" };
  // La provenance reste portée par le credential — jamais par le corps reçu —
  // mais elle se lit maintenant sur la clé elle-même : une clé créée pour
  // PinCode consomme le forfait, une clé d'intégration les crédits.
  const key = await authenticateApiKey(value);
  return key ? { ...key, kind: "api-key" } : null;
}
