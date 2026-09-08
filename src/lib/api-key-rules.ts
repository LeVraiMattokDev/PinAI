import { createHash } from "node:crypto";

export const API_SCOPES = ["ai.generate", "profile.read", "team.read", "team_knowledge.read"] as const;
export type ApiScope = (typeof API_SCOPES)[number];
export function hashSecret(value: string) { return createHash("sha256").update(value).digest("hex"); }
export function validScopes(scopes: unknown): scopes is ApiScope[] { return Array.isArray(scopes) && scopes.every((scope) => API_SCOPES.includes(scope as ApiScope)); }
export function bearerKey(request: Request) { return request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? null; }
