import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { TokenPurpose } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * Jetons à usage unique envoyés par e-mail.
 *
 * Le jeton en clair ne quitte jamais cette fonction : la base ne contient que
 * son empreinte SHA-256. Un accès en lecture à la base ne permet donc pas de
 * fabriquer un lien valide.
 */

const TTL: Record<TokenPurpose, number> = {
  PASSWORD_RESET: 60 * 60 * 1000, // une heure
  EMAIL_VERIFICATION: 7 * 24 * 60 * 60 * 1000, // sept jours
};

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function issueToken(userId: string, purpose: TokenPurpose) {
  // Un seul jeton valide à la fois par usage : demander un nouveau lien
  // invalide le précédent.
  await prisma.authToken.deleteMany({ where: { userId, purpose } });

  const token = randomBytes(32).toString("base64url");
  await prisma.authToken.create({
    data: {
      userId,
      purpose,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + TTL[purpose]),
    },
  });
  return token;
}

/**
 * Valide un jeton et le consomme. Renvoie l'identifiant de l'utilisateur, ou
 * null si le jeton est inconnu, expiré ou déjà utilisé.
 */
export async function consumeToken(token: string, purpose: TokenPurpose) {
  const row = await prisma.authToken.findUnique({
    where: { tokenHash: hash(token) },
  });

  if (!row) return null;
  if (row.purpose !== purpose) return null;

  // La condition est portée par l'écriture elle-même, et non par une lecture
  // préalable : deux requêtes arrivées ensemble liraient toutes deux un
  // `usedAt` nul et consommeraient le même jeton. `count` tranche.
  const reclame = await prisma.authToken.updateMany({
    where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (reclame.count !== 1) return null;

  return row.userId;
}
