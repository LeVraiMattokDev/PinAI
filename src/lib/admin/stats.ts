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

import { budgetDuCycle, pourcentageDuBudget } from "@/lib/budget-rules";
import { DEBUT_DE_PERIODE } from "@/lib/cycle-sql";
import { nombreEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { FUSEAU } from "@/lib/dates";
import {
  mensualise,
  partSortie,
  rapporte,
  variation,
  type Variation,
} from "@/lib/admin/stats-rules";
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
    /** Jetons envoyés au modèle sur 30 jours : contexte, mémoire, question. */
    entree: number;
    /** Jetons rédigés par le modèle sur 30 jours. */
    sortie: number;
    /**
     * Part rédigée, en pourcentage des 30 derniers jours.
     *
     * C'est elle qui décide de la facture : chez tous les fournisseurs, un
     * jeton de sortie se paie trois à cinq fois le prix d'un jeton d'entrée.
     * Deux installations qui consomment le même total ne coûtent donc pas la
     * même chose si l'une répond long et l'autre lit long.
     */
    partSortie: number;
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
    /** Dépensé dans le cycle en cours, en micro-dollars. */
    coutMicros: number;
    /** Budget du cycle, en micro-dollars. 0 = illimité. */
    quota: number;
    percent: number;
  }[];
  assistants: { nom: string; conversations: number; messages: number }[];
  jours: PointJour[];
  /**
   * L'argent.
   *
   * Absent jusqu'ici : la console disait tout de l'usage et rien du revenu,
   * alors que c'est la première question qu'on se pose sur un service payant.
   * Les montants sont en centimes, dans la devise des forfaits.
   */
  revenus: {
    /** Revenu mensuel récurrent, abonnements individuels et sièges d'équipe. */
    mrrCents: number;
    mrrIndividuelCents: number;
    mrrEquipesCents: number;
    /** Abonnements individuels en cours, quel que soit leur statut de paiement. */
    actifs: number;
    /** Paiement en retard : le revenu est compté, mais il n'est pas acquis. */
    enRetard: number;
    /** Résiliations demandées, effectives à la fin de la période en cours. */
    resiliations: number;
    /** Nouveaux abonnements sur les trente derniers jours. */
    nouveaux30: number;
    /** Ce que rapporte chaque forfait, forfaits vides compris. */
    parForfait: { nom: string; abonnes: number; mrrCents: number }[];
  };
  equipes: {
    total: number;
    /** Sièges achetés, toutes équipes confondues. */
    sieges: number;
    /** Sièges effectivement attribués à quelqu'un. */
    siegesAttribues: number;
    membres: number;
    invitationsEnAttente: number;
    documents: number;
  };
  /**
   * De l'inscription au premier euro.
   *
   * Chaque étape est un sous-ensemble de la précédente, ce qui rend les taux
   * lisibles sans calcul : là où la marche est haute, c'est là qu'on perd.
   */
  entonnoir: {
    inscrits: number;
    verifies: number;
    ontEcrit: number;
    revenus: number;
    payants: number;
  };
  /**
   * Trente jours contre les trente précédents.
   *
   * Un total seul ne dit pas si le service monte ou descend. Variation en
   * pourcentage, nulle quand la période précédente était vide — on ne divise
   * pas par zéro et « +∞ % » n'apprend rien.
   */
  tendance: {
    inscriptions: Variation;
    conversations: Variation;
    messages: Variation;
    tokens: Variation;
  };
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
        entree: bigint;
        sortie: bigint;
      }[]
    >`
      SELECT coalesce(sum("totalTokens") FILTER (WHERE "createdAt" >= date_trunc('month', now())), 0) AS mois,
             coalesce(sum("totalTokens") FILTER (WHERE "createdAt" >= now() - interval '30 days'), 0) AS trente,
             coalesce(sum("totalTokens") FILTER (WHERE kind = 'CHAT'), 0) AS chat,
             coalesce(sum("totalTokens") FILTER (WHERE kind IN ('MEMORY', 'TITLE')), 0) AS interne,
             coalesce(sum("totalTokens") FILTER (WHERE estimated), 0) AS estimes,
             coalesce(sum("promptTokens") FILTER (WHERE "createdAt" >= now() - interval '30 days'), 0) AS entree,
             coalesce(sum("completionTokens") FILTER (WHERE "createdAt" >= now() - interval '30 days'), 0) AS sortie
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
             coalesce(sum(t."coutMicros"), 0) AS total
        FROM users u
        LEFT JOIN subscriptions s ON s."userId" = u.id
        LEFT JOIN token_usage t
          ON t."userId" = u.id
         AND t."createdAt" >= ${DEBUT_DE_PERIODE}
         AND t."paidWithCredits" = false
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
      select: { name: true, budgetMensuelCents: true },
    }),
  ]);

  const verifies = await prisma.userSettings.count({
    where: { emailVerified: true },
  });

  const [
    abonnements,
    forfaitsTarifes,
    siegesFactures,
    equipes,
    entonnoirBrut,
    precedent,
  ] = await Promise.all([
    prisma.subscription.findMany({
      select: {
        stripePriceId: true,
        status: true,
        cancelAtPeriodEnd: true,
        createdAt: true,
        user: { select: { planId: true } },
      },
    }),

    prisma.plan.findMany({
      select: {
        id: true,
        name: true,
        priceMonthlyCents: true,
        priceYearlyCents: true,
        stripePriceMonthly: true,
        stripePriceYearly: true,
      },
    }),

    // Un siège offert par un administrateur (`MANUAL`) ne rapporte rien : il
    // compte dans les sièges, pas dans le revenu.
    prisma.$queryRaw<{ planId: string; total: bigint; attribues: bigint }[]>`
      SELECT "planId",
             count(*)                              AS total,
             count(*) FILTER (WHERE "userId" IS NOT NULL) AS attribues
        FROM organization_seats
       WHERE "billingSource" = 'STRIPE'
       GROUP BY "planId"`,

    prisma.$queryRaw<
      {
        equipes: bigint;
        sieges: bigint;
        attribues: bigint;
        membres: bigint;
        invitations: bigint;
        documents: bigint;
      }[]
    >`
      SELECT (SELECT count(*) FROM organizations)                         AS equipes,
             (SELECT count(*) FROM organization_seats)                    AS sieges,
             (SELECT count(*) FROM organization_seats
               WHERE "userId" IS NOT NULL)                                AS attribues,
             (SELECT count(*) FROM organization_members)                  AS membres,
             (SELECT count(*) FROM organization_invitations
               WHERE "acceptedAt" IS NULL AND "expiresAt" > now())        AS invitations,
             (SELECT count(*) FROM organization_knowledge_documents)                AS documents`,

    // Chaque marche est incluse dans la précédente : un compte qui a écrit est
    // forcément inscrit, et on ne compte « revenu » qu'à partir de deux jours
    // distincts — c'est ce qui sépare un essai d'un usage.
    prisma.$queryRaw<{ ontEcrit: bigint; revenus: bigint }[]>`
      SELECT count(*) AS "ontEcrit",
             count(*) FILTER (WHERE jours >= 2) AS revenus
        FROM (
          SELECT c."userId", count(DISTINCT date_trunc('day', m."createdAt")) AS jours
            FROM messages m
            JOIN conversations c ON c.id = m."conversationId"
           WHERE m.role = 'USER'
           GROUP BY c."userId"
        ) t`,

    // Les trente jours d'avant, pour donner un sens aux trente derniers.
    prisma.$queryRaw<
      {
        inscriptions: bigint;
        conversations: bigint;
        messages: bigint;
        tokens: bigint;
      }[]
    >`
      SELECT (SELECT count(*) FROM users
               WHERE "createdAt" >= now() - interval '60 days'
                 AND "createdAt" <  now() - interval '30 days')      AS inscriptions,
             (SELECT count(*) FROM conversations
               WHERE "createdAt" >= now() - interval '60 days'
                 AND "createdAt" <  now() - interval '30 days')      AS conversations,
             (SELECT count(*) FROM messages
               WHERE "createdAt" >= now() - interval '60 days'
                 AND "createdAt" <  now() - interval '30 days')      AS messages,
             (SELECT coalesce(sum("billedTokens"), 0) FROM token_usage
               WHERE "createdAt" >= now() - interval '60 days'
                 AND "createdAt" <  now() - interval '30 days')      AS tokens`,
  ]);

  const parPriceId = new Map(
    forfaitsTarifes.flatMap((p) =>
      [p.stripePriceMonthly, p.stripePriceYearly]
        .filter((id): id is string => Boolean(id))
        .map((id) => [id, p] as const)
    )
  );

  const revenuParForfait = new Map<string, { abonnes: number; mrrCents: number }>();
  let mrrIndividuelCents = 0;
  for (const abonnement of abonnements) {
    if (!rapporte(abonnement.status)) continue;
    const plan = parPriceId.get(abonnement.stripePriceId);
    // Un prix archivé par Stripe puis retiré du forfait n'est plus reliable :
    // on compte l'abonné sans lui inventer un montant.
    const cents = plan ? mensualise(abonnement.stripePriceId, plan) : 0;
    mrrIndividuelCents += cents;
    const cle = plan?.name ?? "Forfait inconnu";
    const ligne = revenuParForfait.get(cle) ?? { abonnes: 0, mrrCents: 0 };
    ligne.abonnes += 1;
    ligne.mrrCents += cents;
    revenuParForfait.set(cle, ligne);
  }

  const prixDuForfait = new Map(forfaitsTarifes.map((p) => [p.id, p]));
  let mrrEquipesCents = 0;
  for (const ligne of siegesFactures) {
    const plan = prixDuForfait.get(ligne.planId);
    if (!plan) continue;
    const cents = plan.priceMonthlyCents * n(ligne.total);
    mrrEquipesCents += cents;
    const entree = revenuParForfait.get(plan.name) ?? { abonnes: 0, mrrCents: 0 };
    entree.abonnes += n(ligne.total);
    entree.mrrCents += cents;
    revenuParForfait.set(plan.name, entree);
  }

  const messagesTotal = n(msg[0]?.total);
  const messagesUtilisateur = n(msg[0]?.utilisateur);
  const conversationsTotal = n(conv[0]?.total);
  const actifs30 = n(activite[0]?.actifs30);
  const totalModeles = modeles.reduce((somme, m) => somme + n(m.total), 0);
  // Un compte sans forfait retombe sur le budget d'environnement, en centimes
  // par mois. Mieux vaut déclarer un forfait gratuit dans la console.
  const REPLI = nombreEnv("MONTHLY_BUDGET_CENTS", 65);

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
    revenus: {
      mrrCents: mrrIndividuelCents + mrrEquipesCents,
      mrrIndividuelCents,
      mrrEquipesCents,
      actifs: abonnements.filter((a) => rapporte(a.status)).length,
      enRetard: abonnements.filter((a) => a.status === "past_due").length,
      resiliations: abonnements.filter(
        (a) => a.cancelAtPeriodEnd && rapporte(a.status)
      ).length,
      nouveaux30: abonnements.filter(
        (a) => a.createdAt >= new Date(Date.now() - 30 * 86_400_000)
      ).length,
      parForfait: [...revenuParForfait.entries()]
        .map(([nom, ligne]) => ({ nom, ...ligne }))
        .sort((a, b) => b.mrrCents - a.mrrCents),
    },
    equipes: {
      total: n(equipes[0]?.equipes),
      sieges: n(equipes[0]?.sieges),
      siegesAttribues: n(equipes[0]?.attribues),
      membres: n(equipes[0]?.membres),
      invitationsEnAttente: n(equipes[0]?.invitations),
      documents: n(equipes[0]?.documents),
    },
    entonnoir: {
      inscrits: n(comptes[0]?.total),
      verifies,
      ontEcrit: n(entonnoirBrut[0]?.ontEcrit),
      revenus: n(entonnoirBrut[0]?.revenus),
      payants: abonnements.filter((a) => rapporte(a.status)).length,
    },
    tendance: {
      inscriptions: variation(
        n(comptes[0]?.nouveaux30),
        n(precedent[0]?.inscriptions)
      ),
      conversations: variation(
        n(conv[0]?.nouvelles30),
        n(precedent[0]?.conversations)
      ),
      messages: variation(n(msg[0]?.nouveaux30), n(precedent[0]?.messages)),
      tokens: variation(n(tokens[0]?.trente), n(precedent[0]?.tokens)),
    },
    tokens: {
      mois: n(tokens[0]?.mois),
      trente: n(tokens[0]?.trente),
      chat: n(tokens[0]?.chat),
      interne: n(tokens[0]?.interne),
      estimes: n(tokens[0]?.estimes),
      parCompteActif: Math.round(n(tokens[0]?.mois) / Math.max(1, actifs30)),
      entree: n(tokens[0]?.entree),
      sortie: n(tokens[0]?.sortie),
      partSortie: partSortie(n(tokens[0]?.entree), n(tokens[0]?.sortie)),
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
      const quota = budgetDuCycle(plan?.budgetMensuelCents ?? REPLI);
      const utilises = n(g.total);
      return {
        id: g.id,
        nom: g.nom,
        email: g.email,
        plan: plan?.name ?? null,
        planSource: entitlement?.source ?? "none",
        organizationName: entitlement?.organizationName ?? null,
        coutMicros: utilises,
        quota,
        percent: pourcentageDuBudget(utilises, quota),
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
