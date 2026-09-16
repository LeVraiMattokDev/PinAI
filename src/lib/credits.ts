import "server-only";

import type { CreditEntryKind } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { journal } from "@/lib/journal";

/**
 * Le solde prépayé d'un compte, et ses mouvements.
 *
 * Les règles pures — ce qu'un appel coûte, si le solde suffit — vivent dans
 * `credits-rules.ts`. Ici, seulement ce qui touche la base.
 */

/** Le compte, créé à la volée : personne n'a à l'ouvrir explicitement. */
export async function compteDeCredits(userId: string) {
  return prisma.creditAccount.upsert({
    where: { userId },
    create: { userId },
    update: {},
    select: {
      id: true,
      soldeMicros: true,
      seuilMicros: true,
      rechargeMicros: true,
    },
  });
}

export async function soldeDeCredits(userId: string): Promise<number> {
  const compte = await prisma.creditAccount.findUnique({
    where: { userId },
    select: { soldeMicros: true },
  });
  return compte?.soldeMicros ?? 0;
}

/**
 * Retire du solde, ou ne fait rien.
 *
 * Tout est dans le `where` : la condition sur le solde et la soustraction
 * partent dans le même `UPDATE`, donc Postgres verrouille la ligne et deux
 * requêtes simultanées ne peuvent pas lire le même solde avant d'écrire. Lire
 * puis écrire dans deux instructions laisserait exactement cette fenêtre, et
 * un compte à découvert au bout.
 *
 * Rend `false` quand le solde ne suffit pas : l'appelant refuse alors l'appel
 * plutôt que de le servir à crédit.
 */
export async function debiterCredits(
  userId: string,
  montantMicros: number,
  libelle: string,
  reference?: string,
): Promise<boolean> {
  if (montantMicros <= 0) return true;
  const compte = await compteDeCredits(userId);

  const maj = await prisma.creditAccount.updateMany({
    where: { userId, soldeMicros: { gte: montantMicros } },
    data: { soldeMicros: { decrement: montantMicros } },
  });
  if (!maj.count) return false;

  // Le journal est écrit après coup : son échec ne doit pas rendre au compte
  // des crédits déjà dépensés. On le signale, on ne le compense pas.
  await prisma.creditEntry
    .create({
      data: {
        accountId: compte.id,
        kind: "USAGE",
        montantMicros: -montantMicros,
        libelle,
        reference,
      },
    })
    .catch((error) => journal.erreur("Mouvement de crédit non journalisé", error));
  return true;
}

/**
 * Ajoute au solde, une seule fois par référence.
 *
 * L'unicité porte sur (compte, type, référence) en base : un webhook Stripe
 * rejoué — et Stripe réessaie trois jours durant — retombe sur la contrainte
 * au lieu de créditer deux fois. On avale l'erreur d'unicité, parce que c'est
 * précisément le résultat voulu.
 */
export async function crediterCredits(
  userId: string,
  montantMicros: number,
  kind: CreditEntryKind,
  libelle: string,
  reference?: string,
): Promise<boolean> {
  if (montantMicros <= 0) return false;
  const compte = await compteDeCredits(userId);

  try {
    await prisma.$transaction([
      prisma.creditEntry.create({
        data: { accountId: compte.id, kind, montantMicros, libelle, reference },
      }),
      prisma.creditAccount.update({
        where: { id: compte.id },
        data: { soldeMicros: { increment: montantMicros } },
      }),
    ]);
    return true;
  } catch (error) {
    // L'écriture du journal vient en premier dans la transaction : si la
    // référence existe déjà, rien n'est crédité.
    const deja =
      typeof error === "object" &&
      error !== null &&
      (error as { code?: string }).code === "P2002";
    if (deja) return false;
    throw error;
  }
}

export type MouvementDeCredit = {
  id: string;
  kind: CreditEntryKind;
  montantMicros: number;
  libelle: string;
  createdAt: Date;
};

/** Les derniers mouvements, le plus récent en tête. */
export async function mouvementsDeCredits(
  userId: string,
  limite = 50,
): Promise<MouvementDeCredit[]> {
  const compte = await prisma.creditAccount.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!compte) return [];
  return prisma.creditEntry.findMany({
    where: { accountId: compte.id },
    orderBy: { createdAt: "desc" },
    take: limite,
    select: {
      id: true,
      kind: true,
      montantMicros: true,
      libelle: true,
      createdAt: true,
    },
  });
}

/**
 * Correction manuelle depuis la console d'administration.
 *
 * Accepte les deux sens, contrairement aux mouvements ordinaires : on ajoute
 * un geste commercial, on retire un crédit accordé par erreur. Un retrait est
 * borné au solde disponible — un compte ne descend pas sous zéro, faute de
 * quoi la prochaine recharge servirait d'abord à éponger une dette que
 * personne n'a contractée.
 *
 * Rend le montant réellement appliqué, qui peut être plus petit que celui
 * demandé, pour que la console dise ce qui s'est passé plutôt que ce qu'on
 * avait tapé.
 */
export async function ajusterCredits(
  userId: string,
  montantMicros: number,
  libelle: string,
): Promise<number> {
  if (!Number.isFinite(montantMicros) || montantMicros === 0) return 0;
  const compte = await compteDeCredits(userId);

  const applique =
    montantMicros < 0
      ? -Math.min(compte.soldeMicros, -montantMicros)
      : montantMicros;
  if (applique === 0) return 0;

  await prisma.$transaction([
    prisma.creditEntry.create({
      data: {
        accountId: compte.id,
        kind: "AJUSTEMENT",
        montantMicros: applique,
        libelle,
      },
    }),
    prisma.creditAccount.update({
      where: { id: compte.id },
      data: { soldeMicros: { increment: applique } },
    }),
  ]);
  return applique;
}
