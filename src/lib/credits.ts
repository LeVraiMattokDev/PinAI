import "server-only";

import type { CreditEntryKind } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { regularisation } from "@/lib/credits-rules";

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

export type Reservation = { accountId: string; entryId: string; montantMicros: number };

/**
 * Bloque le prix maximal d'un appel avant de le lancer, ou ne fait rien.
 *
 * Lire le solde puis débiter à la fin laissait deux appels simultanés passer
 * le contrôle sur le même solde, et le débit final, refusé faute de fonds,
 * rendait l'appel gratuit. Le montant part donc dès le départ, dans un seul
 * `UPDATE ... WHERE solde >= montant` : Postgres verrouille la ligne, et le
 * second appel voit le solde déjà entamé.
 *
 * Le mouvement est écrit dans la même transaction, marqué « en cours » : un
 * redémarrage entre réservation et règlement laisse une trace lisible dans
 * l'historique du compte, plutôt qu'un solde amputé sans explication.
 */
export async function reserverCredits(
  userId: string,
  montantMicros: number,
  libelle: string,
): Promise<Reservation | null> {
  const montant = Math.max(0, Math.round(montantMicros));
  const compte = await compteDeCredits(userId);
  return prisma.$transaction(async (tx) => {
    const maj = await tx.creditAccount.updateMany({
      where: { id: compte.id, soldeMicros: { gte: montant } },
      data: { soldeMicros: { decrement: montant } },
    });
    if (!maj.count) return null;
    const entree = await tx.creditEntry.create({
      data: { accountId: compte.id, kind: "USAGE", montantMicros: -montant, libelle: `${libelle} (en cours)` },
      select: { id: true },
    });
    return { accountId: compte.id, entryId: entree.id, montantMicros: montant };
  });
}

/**
 * Ramène une réservation au coût réel, et rend ce qui a été facturé.
 *
 * Un surplus, possible parce que l'entrée n'était qu'estimée, se prend sur le
 * solde restant par comparaison et échange : le compte ne passe jamais sous
 * zéro, quitte à ne pas tout récupérer sur cet appel.
 */
export async function reglerReservation(
  reservation: Reservation,
  reelMicros: number,
  libelle: string,
): Promise<number> {
  const { rendu, supplement } = regularisation(reservation.montantMicros, reelMicros);
  let pris = 0;
  for (let essai = 0; supplement > 0 && essai < 3; essai += 1) {
    const { soldeMicros } = await prisma.creditAccount.findUniqueOrThrow({
      where: { id: reservation.accountId },
      select: { soldeMicros: true },
    });
    const montant = Math.min(soldeMicros, supplement);
    if (montant <= 0) break;
    const maj = await prisma.creditAccount.updateMany({
      where: { id: reservation.accountId, soldeMicros },
      data: { soldeMicros: { decrement: montant } },
    });
    if (maj.count) { pris = montant; break; }
  }

  const facture = reservation.montantMicros - rendu + pris;
  await prisma.$transaction([
    prisma.creditEntry.update({
      where: { id: reservation.entryId },
      data: { montantMicros: -facture, libelle },
    }),
    ...(rendu > 0
      ? [prisma.creditAccount.update({ where: { id: reservation.accountId }, data: { soldeMicros: { increment: rendu } } })]
      : []),
  ]);
  return facture;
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
