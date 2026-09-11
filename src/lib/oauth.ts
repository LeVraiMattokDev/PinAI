import "server-only";

import { randomBytes, randomUUID } from "node:crypto";
import type { Prisma, UsageSource } from "@/generated/prisma/client";
import { hashSecret, type ApiScope } from "@/lib/api-key-rules";
import {
  PINCODE_CLIENT_ID,
  PINCODE_SCOPES,
  normalizeScopes,
  redirectUriAllowed,
  scopesAllowed,
  sha256Base64Url,
  validPkceVerifier,
} from "@/lib/oauth-rules";
import { prisma } from "@/lib/prisma";

const CODE_TTL_MS = 5 * 60_000;
const ACCESS_TTL_MS = 60 * 60_000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60_000;

export class OAuthError extends Error {
  constructor(
    readonly code: "invalid_request" | "invalid_client" | "invalid_grant" | "invalid_scope" | "access_denied",
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "OAuthError";
  }
}

export async function ensurePinCodeApplication() {
  const clientId = process.env.PINCODE_OAUTH_CLIENT_ID?.trim() || PINCODE_CLIENT_ID;
  return prisma.oAuthApplication.upsert({
    where: { clientId },
    create: {
      clientId,
      name: "PinCode",
      redirectUris: ["http://127.0.0.1/callback"],
      allowedScopes: [...PINCODE_SCOPES, "team.read", "team_knowledge.read"],
      usageSource: "PINCODE",
      isPublic: true,
      firstParty: true,
    },
    update: {
      name: "PinCode",
      allowedScopes: [...PINCODE_SCOPES, "team.read", "team_knowledge.read"],
      usageSource: "PINCODE",
      isPublic: true,
      firstParty: true,
      active: true,
    },
  });
}

export async function oauthApplication(clientId: string) {
  const builtinId = process.env.PINCODE_OAUTH_CLIENT_ID?.trim() || PINCODE_CLIENT_ID;
  if (clientId === builtinId) await ensurePinCodeApplication();
  return prisma.oAuthApplication.findUnique({ where: { clientId } });
}

export async function validateAuthorizationRequest(input: {
  clientId: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
}) {
  if (input.responseType !== "code") throw new OAuthError("invalid_request", "Seul response_type=code est accepté.");
  if (input.codeChallengeMethod !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(input.codeChallenge)) {
    throw new OAuthError("invalid_request", "PKCE S256 est obligatoire.");
  }
  const application = await oauthApplication(input.clientId);
  if (!application?.active) throw new OAuthError("invalid_client", "Application OAuth inconnue.", 401);
  if (!redirectUriAllowed(input.redirectUri, application.redirectUris, application.firstParty && application.usageSource === "PINCODE")) {
    throw new OAuthError("invalid_request", "Adresse de retour non autorisée.");
  }
  const requestedScopes = [...new Set(input.scope.split(/\s+/).filter(Boolean))];
  const scopes = normalizeScopes(requestedScopes);
  if (scopes.length !== requestedScopes.length || !scopesAllowed(requestedScopes, application.allowedScopes)) {
    throw new OAuthError("invalid_scope", "Permissions OAuth invalides.");
  }
  return { application, scopes };
}

export async function issueAuthorizationCode(input: {
  userId: string;
  clientId: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
}) {
  const { application, scopes } = await validateAuthorizationRequest(input);
  const code = `pinai_oac_${randomBytes(32).toString("base64url")}`;
  const authorization = await prisma.oAuthAuthorization.upsert({
    where: { applicationId_userId: { applicationId: application.id, userId: input.userId } },
    create: { applicationId: application.id, userId: input.userId, scopes },
    update: { scopes, revokedAt: null },
  });
  await prisma.oAuthAuthorizationCode.create({
    data: {
      applicationId: application.id,
      authorizationId: authorization.id,
      userId: input.userId,
      codeHash: hashSecret(code),
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      scopes,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });
  return code;
}

type TokenPair = {
  access_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
  scope: string;
};

async function createTokenPair(
  tx: Prisma.TransactionClient,
  authorizationId: string,
  scopes: string[],
  familyId: string = randomUUID(),
): Promise<TokenPair> {
  const access = `pinai_oat_${randomBytes(32).toString("base64url")}`;
  const refresh = `pinai_ort_${randomBytes(48).toString("base64url")}`;
  await Promise.all([
    tx.oAuthAccessToken.create({
      data: {
        authorizationId,
        tokenHash: hashSecret(access),
        prefix: access.slice(0, 16),
        scopes,
        expiresAt: new Date(Date.now() + ACCESS_TTL_MS),
      },
    }),
    tx.oAuthRefreshToken.create({
      data: {
        authorizationId,
        familyId,
        tokenHash: hashSecret(refresh),
        prefix: refresh.slice(0, 16),
        scopes,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    }),
  ]);
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: "Bearer",
    expires_in: Math.floor(ACCESS_TTL_MS / 1000),
    scope: scopes.join(" "),
  };
}

export async function exchangeAuthorizationCode(input: {
  clientId: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<TokenPair> {
  if (!validPkceVerifier(input.codeVerifier)) throw new OAuthError("invalid_grant", "Code verifier PKCE invalide.");
  const record = await prisma.oAuthAuthorizationCode.findUnique({
    where: { codeHash: hashSecret(input.code) },
    include: { application: true, authorization: true, user: { select: { blocked: true } } },
  });
  if (
    !record || record.application.clientId !== input.clientId ||
    record.redirectUri !== input.redirectUri || record.usedAt ||
    record.expiresAt <= new Date() || record.user.blocked ||
    record.authorization.revokedAt || !record.application.active ||
    sha256Base64Url(input.codeVerifier) !== record.codeChallenge
  ) throw new OAuthError("invalid_grant", "Code d'autorisation invalide ou expiré.");

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.oAuthAuthorizationCode.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new OAuthError("invalid_grant", "Ce code a déjà été utilisé.");
    return createTokenPair(tx, record.authorizationId, record.scopes);
  });
}

export async function rotateRefreshToken(input: { clientId: string; refreshToken: string }): Promise<TokenPair> {
  const token = await prisma.oAuthRefreshToken.findUnique({
    where: { tokenHash: hashSecret(input.refreshToken) },
    include: {
      authorization: {
        include: { application: true, user: { select: { blocked: true } } },
      },
    },
  });
  if (!token || token.authorization.application.clientId !== input.clientId) {
    throw new OAuthError("invalid_grant", "Refresh token invalide.");
  }
  if (token.usedAt || token.revokedAt) {
    await prisma.$transaction([
      prisma.oAuthRefreshToken.updateMany({ where: { familyId: token.familyId }, data: { revokedAt: new Date() } }),
      prisma.oAuthAccessToken.updateMany({ where: { authorizationId: token.authorizationId }, data: { revokedAt: new Date() } }),
    ]);
    throw new OAuthError("invalid_grant", "Réutilisation de refresh token détectée.");
  }
  if (
    token.expiresAt <= new Date() || token.authorization.revokedAt ||
    token.authorization.user.blocked || !token.authorization.application.active
  ) throw new OAuthError("invalid_grant", "Refresh token expiré ou révoqué.");

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.oAuthRefreshToken.updateMany({
      where: { id: token.id, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new OAuthError("invalid_grant", "Refresh token déjà utilisé.");
    return createTokenPair(tx, token.authorizationId, token.scopes, token.familyId);
  });
}

export type OAuthPrincipal = {
  id: string;
  userId: string;
  scopes: ApiScope[];
  source: UsageSource;
  applicationId: string;
};

export async function authenticateOAuthAccessToken(value: string | null): Promise<OAuthPrincipal | null> {
  if (!value?.startsWith("pinai_oat_")) return null;
  const token = await prisma.oAuthAccessToken.findUnique({
    where: { tokenHash: hashSecret(value) },
    include: {
      authorization: {
        include: { application: true, user: { select: { blocked: true } } },
      },
    },
  });
  if (
    !token || token.revokedAt || token.expiresAt <= new Date() ||
    token.authorization.revokedAt || token.authorization.user.blocked ||
    !token.authorization.application.active
  ) return null;
  await prisma.oAuthAccessToken.update({ where: { id: token.id }, data: { lastUsedAt: new Date() } });
  return {
    id: token.id,
    userId: token.authorization.userId,
    scopes: normalizeScopes(token.scopes),
    source: token.authorization.application.usageSource,
    applicationId: token.authorization.applicationId,
  };
}

export async function revokeOAuthAuthorization(userId: string, authorizationId: string) {
  return prisma.$transaction(async (tx) => {
    const revoked = await tx.oAuthAuthorization.updateMany({
      where: { id: authorizationId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!revoked.count) return false;
    await Promise.all([
      tx.oAuthAccessToken.updateMany({ where: { authorizationId }, data: { revokedAt: new Date() } }),
      tx.oAuthRefreshToken.updateMany({ where: { authorizationId }, data: { revokedAt: new Date() } }),
    ]);
    return true;
  });
}

export async function listUserOAuthAuthorizations(userId: string) {
  return prisma.oAuthAuthorization.findMany({
    where: { userId, revokedAt: null, application: { active: true } },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      scopes: true,
      createdAt: true,
      application: { select: { name: true } },
      accessTokens: { orderBy: { lastUsedAt: "desc" }, take: 1, select: { lastUsedAt: true } },
    },
  });
}

export async function revokeOAuthToken(value: string) {
  const now = new Date();
  if (value.startsWith("pinai_oat_")) {
    await prisma.oAuthAccessToken.updateMany({ where: { tokenHash: hashSecret(value) }, data: { revokedAt: now } });
  } else if (value.startsWith("pinai_ort_")) {
    const refresh = await prisma.oAuthRefreshToken.findUnique({ where: { tokenHash: hashSecret(value) }, select: { familyId: true, authorizationId: true } });
    if (refresh) {
      await prisma.$transaction([
        prisma.oAuthRefreshToken.updateMany({ where: { familyId: refresh.familyId }, data: { revokedAt: now } }),
        prisma.oAuthAccessToken.updateMany({ where: { authorizationId: refresh.authorizationId }, data: { revokedAt: now } }),
      ]);
    }
  }
}
