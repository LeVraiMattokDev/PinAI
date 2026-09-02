import "server-only";

import type { EmailAudience } from "@/generated/prisma/enums";
import { mailEnabled } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

/**
 * Destinataires d'une annonce.
 *
 * Une annonce ne part jamais à quelqu'un qui a demandé à ne plus en recevoir,
 * ni à un compte bloqué. Un compte dont les réglages n'ont jamais été
 * enregistrés n'a rien refusé : il reste destinataire.
 *
 * Le même filtre sert à compter avant l'envoi et à envoyer, pour que le
 * chiffre annoncé soit celui qui part.
 */
export function filtreAnnonce(audience: EmailAudience, planId: string | null) {
  const base = {
    blocked: false,
    OR: [{ settings: { is: null } }, { settings: { emailNews: true } }],
  };

  switch (audience) {
    case "ABONNES":
      return { ...base, subscription: { isNot: null } };
    case "SANS_ABONNEMENT":
      return { ...base, subscription: { is: null } };
    case "FORFAIT":
      return { ...base, planId };
    default:
      return base;
  }
}

export type EtatAnnonces = {
  mailConfigured: boolean;
  compte: {
    TOUS: number;
    ABONNES: number;
    SANS_ABONNEMENT: number;
    parForfait: Record<string, number>;
  };
  campagnes: {
    id: string;
    subject: string;
    audience: EmailAudience;
    planId: string | null;
    sent: number;
    skipped: number;
  }[];
};

export async function etatDesAnnonces(): Promise<EtatAnnonces> {
  const [tous, abonnes, sansAbonnement, forfaits, campagnes] =
    await Promise.all([
      prisma.user.count({ where: filtreAnnonce("TOUS", null) }),
      prisma.user.count({ where: filtreAnnonce("ABONNES", null) }),
      prisma.user.count({ where: filtreAnnonce("SANS_ABONNEMENT", null) }),
      prisma.user.groupBy({
        by: ["planId"],
        where: filtreAnnonce("TOUS", null),
        _count: { _all: true },
      }),
      prisma.emailCampaign.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          subject: true,
          audience: true,
          planId: true,
          sent: true,
          skipped: true,
        },
      }),
    ]);

  return {
    mailConfigured: mailEnabled,
    compte: {
      TOUS: tous,
      ABONNES: abonnes,
      SANS_ABONNEMENT: sansAbonnement,
      parForfait: Object.fromEntries(
        forfaits
          .filter((f) => f.planId !== null)
          .map((f) => [f.planId as string, f._count._all]),
      ),
    },
    campagnes,
  };
}
