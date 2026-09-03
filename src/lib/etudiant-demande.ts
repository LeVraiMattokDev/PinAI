import "server-only";

import type { StudentStatus } from "@/generated/prisma/enums";
import { journal } from "@/lib/journal";
import { sendDecisionEtudiante } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

/**
 * Les demandes de tarif étudiant.
 *
 * La remise ne se coche pas : elle se demande, et quelqu'un tranche. Entre les
 * deux, la demande attend — c'est l'état par défaut, et celui que la page
 * Tarifs montre au demandeur pour qu'il sache que sa demande existe.
 *
 * Une ligne par compte : ce qui compte est l'état courant. Une demande
 * refusée se redépose, elle repasse en attente et le motif précédent
 * s'efface — on ne garde pas un refus au visage de quelqu'un qui apporte
 * enfin son attestation.
 */

export type DemandeEtudiante = {
  statut: StudentStatus;
  etablissement: string;
  /** Motif du refus, à montrer au demandeur. */
  motif: string | null;
  depuis: Date;
};

const MAX_ETABLISSEMENT = 160;
const MAX_JUSTIFICATION = 600;

/** L'état de la demande d'un compte, ou null s'il n'en a jamais déposé. */
export async function demandeDe(
  userId: string,
): Promise<DemandeEtudiante | null> {
  const d = await prisma.studentRequest.findUnique({
    where: { userId },
    select: {
      status: true,
      etablissement: true,
      motif: true,
      createdAt: true,
    },
  });
  if (!d) return null;
  return {
    statut: d.status,
    etablissement: d.etablissement,
    motif: d.motif,
    depuis: d.createdAt,
  };
}

/** Le compte a-t-il droit au tarif étudiant, là, maintenant ? */
export async function tarifEtudiantAccorde(userId: string): Promise<boolean> {
  const d = await prisma.studentRequest.findUnique({
    where: { userId },
    select: { status: true },
  });
  return d?.status === "ACCEPTEE";
}

/**
 * Dépose ou redépose une demande.
 *
 * Une demande acceptée ne se redépose pas : il n'y aurait rien à y gagner, et
 * la repasser en attente retirerait la remise à quelqu'un qui l'avait.
 */
export async function deposerDemande(
  userId: string,
  saisie: { etablissement: string; justification?: string; carte: string },
): Promise<{ ok: boolean; motif?: string }> {
  const existante = await prisma.studentRequest.findUnique({
    where: { userId },
    select: { status: true },
  });

  if (existante?.status === "ACCEPTEE") {
    return { ok: false, motif: "Le tarif étudiant vous est déjà accordé." };
  }
  if (existante?.status === "EN_ATTENTE") {
    return { ok: false, motif: "Votre demande est déjà en cours d'examen." };
  }

  const donnees = {
    status: "EN_ATTENTE" as const,
    etablissement: saisie.etablissement.trim().slice(0, MAX_ETABLISSEMENT),
    justification:
      saisie.justification?.trim().slice(0, MAX_JUSTIFICATION) || null,
    carte: saisie.carte,
    carteRecue: true,
    // Une nouvelle demande repart vierge : ni date de décision, ni motif de
    // refus qui traînerait sous les yeux du demandeur.
    decidedAt: null,
    decidedBy: null,
    motif: null,
  };

  await prisma.studentRequest.upsert({
    where: { userId },
    create: { userId, ...donnees },
    update: donnees,
  });

  return { ok: true };
}

/** Les demandes, celles qui attendent en tête. */
export async function listerDemandes() {
  const demandes = await prisma.studentRequest.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 200,
    select: {
      id: true,
      status: true,
      etablissement: true,
      justification: true,
      motif: true,
      createdAt: true,
      decidedAt: true,
      // Surtout pas `carte` : un mégaoctet de base64 par ligne, pour une
      // liste qui n'en montre aucune.
      carteRecue: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });
  // `EN_ATTENTE` vient en tête de l'énumération : l'ordre alphabétique de
  // Postgres ne le garantirait pas, on remet donc les demandes qui attendent
  // devant, ce sont les seules sur lesquelles il y a quelque chose à faire.
  return demandes.sort((a, b) => {
    const poids = (s: StudentStatus) => (s === "EN_ATTENTE" ? 0 : 1);
    return poids(a.status) - poids(b.status) ||
      b.createdAt.getTime() - a.createdAt.getTime();
  });
}

/** La photo d'une demande, pour la route qui la sert aux administrateurs. */
export async function carteDe(demandeId: string): Promise<string | null> {
  const d = await prisma.studentRequest.findUnique({
    where: { id: demandeId },
    select: { carte: true },
  });
  return d?.carte ?? null;
}

export async function demandesEnAttente(): Promise<number> {
  return prisma.studentRequest.count({ where: { status: "EN_ATTENTE" } });
}

/**
 * Tranche une demande, et prévient le demandeur.
 *
 * L'e-mail part sans qu'on l'attende : une décision prise doit être
 * enregistrée même si le relais SMTP boude, et l'écran de la console ne doit
 * pas rester en attente d'un envoi.
 */
export async function deciderDemande(
  adminId: string,
  demandeId: string,
  accepte: boolean,
  motif?: string,
): Promise<boolean> {
  const demande = await prisma.studentRequest.findUnique({
    where: { id: demandeId },
    select: { id: true, user: { select: { email: true, name: true } } },
  });
  if (!demande) return false;

  await prisma.studentRequest.update({
    where: { id: demandeId },
    data: {
      status: accepte ? "ACCEPTEE" : "REFUSEE",
      decidedAt: new Date(),
      decidedBy: adminId,
      motif: accepte ? null : motif?.trim().slice(0, MAX_JUSTIFICATION) || null,
      // La photo a servi : on ne la garde pas. Ce qui reste, c'est la
      // décision — pas la pièce d'identité qui l'a fondée.
      carte: null,
      carteRecue: false,
    },
  });

  void sendDecisionEtudiante(demande.user.email, {
    accepte,
    motif: accepte ? null : (motif?.trim() ?? null),
  }).catch((erreur) =>
    journal.erreur("Décision étudiante non annoncée", erreur),
  );

  return true;
}
