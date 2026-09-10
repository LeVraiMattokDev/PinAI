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

import { DEBUT_DE_PERIODE } from "@/lib/cycle-sql";
import { nombreEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { FUSEAU } from "@/lib/dates";
import { resolveUserEntitlements } from "@/lib/entitlement";

const JOURS = 30;

const jourCourt = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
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
  };
  memoire: { fiches: number; parCompte: number };
  tokens: {
    /** Depuis le 1er du mois calendaire : l'activité du service, pas un quota. */
    mois: number;
    trente: number;
    /** Part dépensée à répondre, par opposition aux tâches internes. */
    chat: number;
    interne: number;
    /** Décomptes que le fournisseur n'a pas rendus et qu'on a estimés. */
    estimes: number;
    /** Moyenne sur les comptes qui ont écrit ce mois-ci. */
    parCompteActif: number;
  };
  modeles: {
    nom: string;
    appels: number;
    tokens: number;
    part: number;
    estimes: number;
  }[];
  /** Les comptes qui pèsent le plus ce mois-ci, quota compris. */
  gros: {
    id: string;
    nom: string | null;
    email: string;
    plan: string | null;
    planSource: "personal" | "organization" | "none";
    organizationName: string | null;
    tokens: number;
    quota: number;
    percent: number;
  }[];
  assistants: { nom: string; conversations: number; messages: number }[];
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
        }[]
      >`
        SELECT count(*) AS total,
               count(*) FILTER (WHERE "createdAt" >= now() - interval '30 days') AS "nouveaux30",
               count(*) FILTER (WHERE role = 'USER')                             AS utilisateur,
               count(*) FILTER (WHERE cardinality(images) > 0)                   AS "avecImage",
               coalesce(sum(cardinality(images)), 0)                             AS images
          FROM messages`,

      prisma.$queryRaw<{ fiches: bigint; comptes: bigint }[]>`
        SELECT count(*) AS fiches, count(DISTINCT "userId") AS comptes
          FROM user_memories`,

      prisma.$queryRaw<{ nom: string; total: bigint; messages: bigint }[]>`
        SELECT coalesce(p.name, 'Assistant supprimé') AS nom,
               count(DISTINCT c.id) AS total,
               count(m.id) FILTER (WHERE m.role = 'ASSISTANT') AS messages
          FROM conversations c
          LEFT JOIN personas p ON p.id = c."personaId"
          LEFT JOIN messages m ON m."conversationId" = c.id
         GROUP BY 1
         ORDER BY 2 DESC`,

      parJour(),
    ]);

  // Les ajustements passés à la main ne sont pas de la consommation : les
  // compter ferait passer une faveur pour un coût.
  const [tokens, modeles, gros] = await Promise.all([
    prisma.$queryRaw<
      {
        mois: bigint;
        trente: bigint;
        chat: bigint;
        interne: bigint;
        estimes: bigint;
      }[]
    >`
      SELECT coalesce(sum("totalTokens") FILTER (WHERE "createdAt" >= date_trunc('month', now())), 0) AS mois,
             coalesce(sum("totalTokens") FILTER (WHERE "createdAt" >= now() - interval '30 days'), 0) AS trente,
             coalesce(sum("totalTokens") FILTER (WHERE kind = 'CHAT'), 0) AS chat,
             coalesce(sum("totalTokens") FILTER (WHERE kind IN ('MEMORY', 'TITLE')), 0) AS interne,
             coalesce(sum("totalTokens") FILTER (WHERE estimated), 0) AS estimes
        FROM token_usage
       WHERE kind <> 'AJUSTEMENT'`,

    prisma.$queryRaw<
      { nom: string; appels: bigint; total: bigint; estimes: bigint }[]
    >`
      SELECT model AS nom,
             count(*) AS appels,
             coalesce(sum("totalTokens"), 0) AS total,
             count(*) FILTER (WHERE estimated) AS estimes
        FROM token_usage
       WHERE kind <> 'AJUSTEMENT'
       GROUP BY 1
       ORDER BY 3 DESC`,

    // L'usage de la période en cours, ajustements compris cette fois : c'est ce
    // que l'utilisateur voit dans sa barre de quota. Cette période suit sa date
    // anniversaire — souscription, ou création du compte — et non le calendrier,
    // donc chaque compte a la sienne.
    prisma.$queryRaw<
      {
        id: string;
        nom: string | null;
        email: string;
        total: bigint;
      }[]
    >`
      SELECT u.id, u.name AS nom, u.email,
             coalesce(sum(t."billedTokens"), 0) AS total
        FROM users u
        LEFT JOIN subscriptions s ON s."userId" = u.id
        LEFT JOIN token_usage t
          ON t."userId" = u.id
         AND t."createdAt" >= ${DEBUT_DE_PERIODE}
       GROUP BY u.id, u.name, u.email
      HAVING coalesce(sum(t."totalTokens"), 0) > 0
       ORDER BY total DESC
       LIMIT 10`,
  ]);

  const [grosEntitlements, freePlan] = await Promise.all([
    resolveUserEntitlements(gros.map((account) => account.id)),
    prisma.plan.findFirst({
      where: { isFree: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { name: true, tokenQuota: true },
    }),
  ]);

  const verifies = await prisma.userSettings.count({
    where: { emailVerified: true },
  });

  const messagesTotal = n(msg[0]?.total);
  const messagesUtilisateur = n(msg[0]?.utilisateur);
  const conversationsTotal = n(conv[0]?.total);
  const actifs30 = n(activite[0]?.actifs30);
  const totalModeles = modeles.reduce((somme, m) => somme + n(m.total), 0);
  // Un compte sans forfait retombe sur le quota d'environnement.
  const REPLI = nombreEnv(
    "WEEKLY_TOKEN_QUOTA",
    nombreEnv("MONTHLY_TOKEN_QUOTA", 500_000),
  );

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
    },
    memoire: {
      fiches: n(mem[0]?.fiches),
      parCompte: moyenne(n(mem[0]?.fiches), n(mem[0]?.comptes)),
    },
    tokens: {
      mois: n(tokens[0]?.mois),
      trente: n(tokens[0]?.trente),
      chat: n(tokens[0]?.chat),
      interne: n(tokens[0]?.interne),
      estimes: n(tokens[0]?.estimes),
      parCompteActif: Math.round(n(tokens[0]?.mois) / Math.max(1, actifs30)),
    },
    modeles: modeles.map((m) => ({
      nom: m.nom,
      appels: n(m.appels),
      tokens: n(m.total),
      part: totalModeles === 0 ? 0 : n(m.total) / totalModeles,
      estimes: n(m.estimes),
    })),
    gros: gros.map((g) => {
      const entitlement = grosEntitlements.get(g.id);
      const plan = entitlement?.plan ?? freePlan;
      const quota = plan?.tokenQuota ?? REPLI;
      const utilises = n(g.total);
      return {
        id: g.id,
        nom: g.nom,
        email: g.email,
        plan: plan?.name ?? null,
        planSource: entitlement?.source ?? "none",
        organizationName: entitlement?.organizationName ?? null,
        tokens: utilises,
        quota,
        percent:
          quota === 0 ? 0 : Math.min(100, Math.round((utilises / quota) * 100)),
      };
    }),
    assistants: assistants.map((a) => ({
      nom: a.nom,
      conversations: n(a.total),
      messages: n(a.messages),
    })),
    jours,
  };
}
