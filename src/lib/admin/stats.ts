/**
 * Statistiques de la console d'administration.
 *
 * Tout est calculé en SQL plutôt qu'en mémoire : ces chiffres traversent des
 * tables entières, et il n'y a aucune raison de ramener les lignes côté Node
 * pour les compter. Les agrégats Postgres renvoient des `bigint`, d'où les
 * conversions systématiques en `number`.
 *
 * Aucun de ces chiffres n'est montré aux utilisateurs : la console est
 * réservée aux administrateurs.
 */

import { prisma } from "@/lib/prisma";

const JOURS = 30;

const jourCourt = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "short",
});

export type PointJour = {
  label: string;
  inscriptions: number;
  conversations: number;
  messages: number;
};

export type SiteStats = {
  comptes: {
    total: number;
    nouveaux30: number;
    nouveaux7: number;
    actifs30: number;
    actifs7: number;
    fideles30: number;
    verifies: number;
    suspendus: number;
    admins: number;
    avecMemoire: number;
  };
  conversations: {
    total: number;
    nouvelles30: number;
    /** Messages par conversation, toutes conversations confondues. */
    messagesMoyens: number;
    /** Conversations par compte ayant écrit au moins une fois. */
    parCompteActif: number;
  };
  messages: {
    total: number;
    nouveaux30: number;
    utilisateur: number;
    assistant: number;
    avecImage: number;
    images: number;
    reflexion: number;
  };
  memoire: { fiches: number; parCompte: number };
  assistants: { nom: string; conversations: number }[];
  jours: PointJour[];
};

/** Postgres compte en bigint ; le reste du code veut des nombres. */
const n = (v: unknown) => Number(v ?? 0);

/** Deux décimales, pour les moyennes. */
const moyenne = (haut: number, bas: number) =>
  bas === 0 ? 0 : Math.round((haut / bas) * 10) / 10;

/**
 * Trente jours d'activité, jours creux compris. Sans le remplissage, un
 * graphique se resserre dès qu'une journée n'a rien produit et devient
 * illisible d'une semaine à l'autre.
 */
async function parJour(): Promise<PointJour[]> {
  const [inscriptions, conversations, messages] = await Promise.all([
    prisma.$queryRaw<{ jour: Date; total: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS jour, count(*) AS total
        FROM users
       WHERE "createdAt" >= now() - make_interval(days => ${JOURS})
       GROUP BY 1`,
    prisma.$queryRaw<{ jour: Date; total: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS jour, count(*) AS total
        FROM conversations
       WHERE "createdAt" >= now() - make_interval(days => ${JOURS})
       GROUP BY 1`,
    prisma.$queryRaw<{ jour: Date; total: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS jour, count(*) AS total
        FROM messages
       WHERE "createdAt" >= now() - make_interval(days => ${JOURS})
       GROUP BY 1`,
  ]);

  const cle = (d: Date) => d.toISOString().slice(0, 10);
  const index = (rows: { jour: Date; total: bigint }[]) =>
    new Map(rows.map((r) => [cle(r.jour), n(r.total)]));

  const parInscription = index(inscriptions);
  const parConversation = index(conversations);
  const parMessage = index(messages);

  const out: PointJour[] = [];
  for (let i = JOURS - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const k = cle(d);
    out.push({
      label: jourCourt.format(d),
      inscriptions: parInscription.get(k) ?? 0,
      conversations: parConversation.get(k) ?? 0,
      messages: parMessage.get(k) ?? 0,
    });
  }
  return out;
}

export async function siteStats(): Promise<SiteStats> {
  const [comptes, activite, fideles, conv, msg, mem, assistants, jours] =
    await Promise.all([
      prisma.$queryRaw<
        {
          total: bigint;
          nouveaux30: bigint;
          nouveaux7: bigint;
          suspendus: bigint;
          admins: bigint;
        }[]
      >`
        SELECT count(*) AS total,
               count(*) FILTER (WHERE "createdAt" >= now() - interval '30 days') AS "nouveaux30",
               count(*) FILTER (WHERE "createdAt" >= now() - interval '7 days')  AS "nouveaux7",
               count(*) FILTER (WHERE blocked)                                   AS suspendus,
               count(*) FILTER (WHERE role = 'ADMIN')                            AS admins
          FROM users`,

      // « Actif » = a écrit au moins un message sur la période. Ouvrir l'app
      // sans rien envoyer ne compte pas.
      prisma.$queryRaw<{ actifs30: bigint; actifs7: bigint }[]>`
        SELECT count(DISTINCT c."userId") FILTER (WHERE m."createdAt" >= now() - interval '30 days') AS "actifs30",
               count(DISTINCT c."userId") FILTER (WHERE m."createdAt" >= now() - interval '7 days')  AS "actifs7"
          FROM messages m
          JOIN conversations c ON c.id = m."conversationId"
         WHERE m.role = 'USER'`,

      // Revenus au moins un deuxième jour : le seul chiffre qui distingue un
      // essai d'un usage.
      prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS total FROM (
          SELECT c."userId"
            FROM messages m
            JOIN conversations c ON c.id = m."conversationId"
           WHERE m.role = 'USER'
             AND m."createdAt" >= now() - interval '30 days'
           GROUP BY c."userId"
          HAVING count(DISTINCT date_trunc('day', m."createdAt")) >= 2
        ) t`,

      prisma.$queryRaw<{ total: bigint; nouvelles30: bigint }[]>`
        SELECT count(*) AS total,
               count(*) FILTER (WHERE "createdAt" >= now() - interval '30 days') AS "nouvelles30"
          FROM conversations`,

      prisma.$queryRaw<
        {
          total: bigint;
          nouveaux30: bigint;
          utilisateur: bigint;
          avecImage: bigint;
          images: bigint;
          reflexion: bigint;
        }[]
      >`
        SELECT count(*) AS total,
               count(*) FILTER (WHERE "createdAt" >= now() - interval '30 days') AS "nouveaux30",
               count(*) FILTER (WHERE role = 'USER')                             AS utilisateur,
               count(*) FILTER (WHERE cardinality(images) > 0)                   AS "avecImage",
               coalesce(sum(cardinality(images)), 0)                             AS images,
               count(*) FILTER (WHERE "deepThink")                               AS reflexion
          FROM messages`,

      prisma.$queryRaw<{ fiches: bigint; comptes: bigint }[]>`
        SELECT count(*) AS fiches, count(DISTINCT "userId") AS comptes
          FROM user_memories`,

      prisma.$queryRaw<{ nom: string; total: bigint }[]>`
        SELECT coalesce(p.name, 'Assistant supprimé') AS nom, count(*) AS total
          FROM conversations c
          LEFT JOIN personas p ON p.id = c."personaId"
         GROUP BY 1
         ORDER BY 2 DESC`,

      parJour(),
    ]);

  const verifies = await prisma.userSettings.count({
    where: { emailVerified: true },
  });

  const messagesTotal = n(msg[0]?.total);
  const messagesUtilisateur = n(msg[0]?.utilisateur);
  const conversationsTotal = n(conv[0]?.total);
  const actifs30 = n(activite[0]?.actifs30);

  return {
    comptes: {
      total: n(comptes[0]?.total),
      nouveaux30: n(comptes[0]?.nouveaux30),
      nouveaux7: n(comptes[0]?.nouveaux7),
      actifs30,
      actifs7: n(activite[0]?.actifs7),
      fideles30: n(fideles[0]?.total),
      verifies,
      suspendus: n(comptes[0]?.suspendus),
      admins: n(comptes[0]?.admins),
      avecMemoire: n(mem[0]?.comptes),
    },
    conversations: {
      total: conversationsTotal,
      nouvelles30: n(conv[0]?.nouvelles30),
      messagesMoyens: moyenne(messagesTotal, conversationsTotal),
      parCompteActif: moyenne(conversationsTotal, actifs30),
    },
    messages: {
      total: messagesTotal,
      nouveaux30: n(msg[0]?.nouveaux30),
      utilisateur: messagesUtilisateur,
      assistant: messagesTotal - messagesUtilisateur,
      avecImage: n(msg[0]?.avecImage),
      images: n(msg[0]?.images),
      reflexion: n(msg[0]?.reflexion),
    },
    memoire: {
      fiches: n(mem[0]?.fiches),
      parCompte: moyenne(n(mem[0]?.fiches), n(mem[0]?.comptes)),
    },
    assistants: assistants.map((a) => ({
      nom: a.nom,
      conversations: n(a.total),
    })),
    jours,
  };
}
