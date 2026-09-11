import { createHash } from "node:crypto";
import { API_SCOPES, type ApiScope } from "@/lib/api-key-rules";

export const PINCODE_CLIENT_ID = "pincode-cli";
export const PINCODE_SCOPES = ["ai.generate", "profile.read"] as const satisfies readonly ApiScope[];

export function sha256Base64Url(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

export function validPkceVerifier(value: string) {
  return /^[A-Za-z0-9._~-]{43,128}$/.test(value);
}

export function normalizeScopes(value: string | string[]) {
  const requested = Array.isArray(value) ? value : value.split(/\s+/);
  return [...new Set(requested.filter((scope): scope is ApiScope => API_SCOPES.includes(scope as ApiScope)))];
}

export function scopesAllowed(requested: string[], allowed: string[]) {
  return requested.length > 0 && requested.every((scope) => allowed.includes(scope));
}

/**
 * Les clients ordinaires doivent correspondre exactement. PinCode est un
 * client natif : RFC 8252 autorise un port loopback choisi au lancement.
 */
export function redirectUriAllowed(
  candidate: string,
  registered: string[],
  allowLoopbackPort = false,
) {
  let uri: URL;
  try {
    uri = new URL(candidate);
  } catch {
    return false;
  }
  if (uri.username || uri.password || uri.hash) return false;

  if (allowLoopbackPort) {
    const loopback = uri.hostname === "127.0.0.1" || uri.hostname === "[::1]";
    if (uri.protocol === "http:" && loopback && uri.pathname === "/callback") return true;
  }
  return registered.includes(uri.toString());
}

export function appendOAuthResult(
  redirectUri: string,
  values: Record<string, string | undefined>,
) {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  return url.toString();
}
