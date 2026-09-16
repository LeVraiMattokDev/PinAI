/**
 * Compare Stripe à la base, et signale ce qui a divergé.
 *
 *   npm run stripe:reconcilier
 *   npm run stripe:reconcilier -- --appliquer
 *
 * Les webhooks sont la seule chose qui écrit la facturation locale. Ils sont
 * fiables, mais pas infaillibles : une panne de base pendant une rafale, un
 * secret tourné sans redéploiement, un événement abandonné par Stripe après
 * ses trois jours de réessais, et le compte reste sur l'ancien forfait — en
 * payant le nouveau, ou l'inverse. Rien dans l'application ne le dit, parce
 * que l'application ne relit jamais Stripe.
 *
 * Sans `--appliquer`, ce script ne touche à rien : il lit, il compare, il
 * énumère. C'est volontairement la valeur par défaut, parce qu'un correctif
 * automatique sur une divergence mal comprise coûte plus cher que la
 * divergence.
 *
 * Avec `--appliquer`, il réaligne le reflet local sur Stripe — statut, prix,
 * fin de période, résiliation programmée — et le forfait du compte, en
 * passant par `planIdApresAbonnement`, la même règle que le webhook. Stripe
 * reste la source de vérité dans les deux sens : on ne pousse jamais rien
 * vers Stripe depuis ici.
 */
import "dotenv/config";
import Stripe from "stripe";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  abonnementDonneDroit,
  planIdApresAbonnement,
} from "../src/lib/stripe-rules";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

type Divergence = {
  /** Ce qu'on répare, en une ligne lisible dans un terminal. */
  quoi: string;
  abonnement: string;
  attendu: string;
  trouve: string;
  /** Posé quand `--appliquer` a effectivement écrit. */
  repare?: boolean;
};

const divergences: Divergence[] = [];
let comparees = 0;

function note(d: Divergence) {
  divergences.push(d);
}

/** Deux dates au même instant, `null` compris. */
function memeInstant(a: Date | null, b: Date | null) {
  if (a === null || b === null) return a === b;
  return a.getTime() === b.getTime();
}

function dateDeFinDePeriode(abonnement: Stripe.Subscription): Date | null {
  const item = abonnement.items.data[0];
  return item?.current_period_end
    ? new Date(item.current_period_end * 1000)
    : null;
}

function identifiantClient(abonnement: Stripe.Subscription) {
  return typeof abonnement.customer === "string"
    ? abonnement.customer
    : abonnement.customer.id;
}

/**
 * Un abonnement personnel : le compte, son reflet local, son forfait.
 */
async function comparerPersonnel(
  abonnement: Stripe.Subscription,
  appliquer: boolean,
) {
  const customerId = identifiantClient(abonnement);
  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true, email: true, planId: true },
  });
  if (!user) {
    // Pas forcément une anomalie : un client Stripe peut appartenir à une
    // autre installation partageant la même clé. On le signale sans le
    // réparer, parce qu'il n'y a rien à réparer ici.
    note({
      quoi: "client Stripe sans compte local",
      abonnement: abonnement.id,
      attendu: "un compte portant ce stripeCustomerId",
      trouve: customerId,
    });
    return;
  }

  const priceId = abonnement.items.data[0]?.price?.id ?? "";
  const finDePeriode = dateDeFinDePeriode(abonnement);

  const local = await prisma.subscription.findUnique({
    where: { stripeSubscriptionId: abonnement.id },
    select: {
      status: true,
      stripePriceId: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
    },
  });

  if (!local) {
    note({
      quoi: `abonnement absent en base (${user.email})`,
      abonnement: abonnement.id,
      attendu: `statut ${abonnement.status}`,
      trouve: "aucune ligne",
      repare: appliquer ? await ecrireReflet(user.id, abonnement) : undefined,
    });
  } else {
    const ecarts: string[] = [];
    if (local.status !== abonnement.status) {
      ecarts.push(`statut ${local.status} → ${abonnement.status}`);
    }
    if (local.stripePriceId !== priceId) {
      ecarts.push(`prix ${local.stripePriceId} → ${priceId}`);
    }
    if (!memeInstant(local.currentPeriodEnd, finDePeriode)) {
      ecarts.push(
        `fin de période ${local.currentPeriodEnd?.toISOString() ?? "—"} → ${finDePeriode?.toISOString() ?? "—"}`,
      );
    }
    if (local.cancelAtPeriodEnd !== abonnement.cancel_at_period_end) {
      ecarts.push(
        `résiliation programmée ${local.cancelAtPeriodEnd} → ${abonnement.cancel_at_period_end}`,
      );
    }
    if (ecarts.length > 0) {
      note({
        quoi: `reflet local désaccordé (${user.email})`,
        abonnement: abonnement.id,
        attendu: ecarts.join(", "),
        trouve: "en base",
        repare: appliquer ? await ecrireReflet(user.id, abonnement) : undefined,
      });
    }
  }

  // Le forfait, ensuite : c'est lui qui décide du quota, donc c'est la
  // divergence qui se voit le jour même chez la personne concernée.
  const donneDroit = abonnementDonneDroit(abonnement.status);
  const metaPlanId = abonnement.metadata.planId;
  const trouve = donneDroit
    ? ((metaPlanId
        ? await prisma.plan.findUnique({
            where: { id: metaPlanId },
            select: { id: true },
          })
        : null) ??
      (await prisma.plan.findFirst({
        where: {
          OR: [{ stripePriceMonthly: priceId }, { stripePriceYearly: priceId }],
        },
        select: { id: true },
      })))
    : null;
  const gratuit = donneDroit
    ? null
    : await prisma.plan.findFirst({ where: { isFree: true }, select: { id: true } });

  const decision = planIdApresAbonnement({
    donneDroit,
    trouve: trouve?.id ?? null,
    actuel: user.planId,
    gratuit: gratuit?.id ?? null,
  });

  // `conserve` veut dire « le prix est archivé, on garde ce qui est en
  // place » : ce n'est pas une divergence, c'est la règle qui s'applique.
  if (!decision.conserve && decision.planId !== user.planId) {
    let repare: boolean | undefined;
    if (appliquer) {
      await prisma.user.update({
        where: { id: user.id },
        data: { planId: decision.planId },
      });
      repare = true;
    }
    note({
      quoi: `forfait du compte (${user.email})`,
      abonnement: abonnement.id,
      attendu: decision.planId ?? "aucun",
      trouve: user.planId ?? "aucun",
      repare,
    });
  }
}

async function ecrireReflet(userId: string, abonnement: Stripe.Subscription) {
  const priceId = abonnement.items.data[0]?.price?.id ?? "";
  const donnees = {
    stripeCustomerId: identifiantClient(abonnement),
    stripePriceId: priceId,
    status: abonnement.status,
    currentPeriodEnd: dateDeFinDePeriode(abonnement),
    cancelAtPeriodEnd: abonnement.cancel_at_period_end,
  };
  await prisma.subscription.upsert({
    where: { stripeSubscriptionId: abonnement.id },
    create: { userId, stripeSubscriptionId: abonnement.id, ...donnees },
    update: donnees,
  });
  return true;
}

/**
 * Un abonnement d'équipe : on ne compare que la facturation.
 *
 * Les sièges ne sont volontairement pas réalignés ici. Leur nombre se règle
 * dans la console, une divergence peut venir d'un achat en cours, et en
 * fabriquer ou en supprimer d'autorité retirerait l'accès à quelqu'un sans
 * que personne ne l'ait demandé.
 */
async function comparerEquipe(
  abonnement: Stripe.Subscription,
  organizationId: string,
  appliquer: boolean,
) {
  const facturation = await prisma.organizationBilling.findUnique({
    where: { organizationId },
    select: { status: true, currentPeriodEnd: true, cancelAtPeriodEnd: true },
  });
  if (!facturation) {
    note({
      quoi: `équipe sans ligne de facturation (${organizationId})`,
      abonnement: abonnement.id,
      attendu: `statut ${abonnement.status}`,
      trouve: "aucune ligne",
    });
    return;
  }

  const finDePeriode = dateDeFinDePeriode(abonnement);
  const desaccorde =
    facturation.status !== abonnement.status ||
    !memeInstant(facturation.currentPeriodEnd, finDePeriode) ||
    facturation.cancelAtPeriodEnd !== abonnement.cancel_at_period_end;
  if (!desaccorde) return;

  let repare: boolean | undefined;
  if (appliquer) {
    await prisma.organizationBilling.update({
      where: { organizationId },
      data: {
        status: abonnement.status,
        currentPeriodEnd: finDePeriode,
        cancelAtPeriodEnd: abonnement.cancel_at_period_end,
      },
    });
    repare = true;
  }
  note({
    quoi: `facturation d'équipe désaccordée (${organizationId})`,
    abonnement: abonnement.id,
    attendu: `statut ${abonnement.status}`,
    trouve: `statut ${facturation.status}`,
    repare,
  });
}

/**
 * Le sens inverse : une ligne locale dont l'abonnement n'existe plus chez
 * Stripe. Elle se voit en comparant les identifiants vus pendant le parcours.
 */
async function orphelinsLocaux(vus: Set<string>) {
  const locaux = await prisma.subscription.findMany({
    select: { stripeSubscriptionId: true, status: true, user: { select: { email: true } } },
  });
  for (const local of locaux) {
    if (vus.has(local.stripeSubscriptionId)) continue;
    note({
      quoi: `ligne locale sans abonnement Stripe (${local.user.email})`,
      abonnement: local.stripeSubscriptionId,
      attendu: "un abonnement chez Stripe",
      trouve: `statut local ${local.status}`,
    });
  }
}

async function main() {
  const appliquer = process.argv.includes("--appliquer");
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) {
    console.error("STRIPE_SECRET_KEY manquante : rien à comparer.");
    process.exitCode = 1;
    return;
  }

  const stripe = new Stripe(cle);
  const vus = new Set<string>();

  console.log(
    appliquer
      ? "Réconciliation Stripe → base, écriture activée.\n"
      : "Réconciliation Stripe → base, lecture seule. Ajoutez --appliquer pour corriger.\n",
  );

  // `status: "all"` : un abonnement résilié chez Stripe et encore actif en
  // base est précisément le cas qu'on cherche. L'ignorer rendrait le script
  // aveugle à la divergence la plus coûteuse — un quota payant servi
  // gratuitement.
  for await (const abonnement of stripe.subscriptions.list({
    status: "all",
    limit: 100,
  })) {
    comparees += 1;
    vus.add(abonnement.id);
    const organizationId = abonnement.metadata.pinai_organization_id;
    if (abonnement.metadata.pinai_pending_organization_checkout_id) {
      // Paiement d'équipe en cours de matérialisation : il n'y a pas encore
      // d'équipe à comparer, et ce n'est pas une anomalie.
      continue;
    }
    if (organizationId) {
      await comparerEquipe(abonnement, organizationId, appliquer);
    } else {
      await comparerPersonnel(abonnement, appliquer);
    }
  }

  await orphelinsLocaux(vus);

  if (divergences.length === 0) {
    console.log(`${comparees} abonnements comparés, aucune divergence.`);
    return;
  }

  for (const d of divergences) {
    const marque = d.repare ? "corrigé" : "à corriger";
    console.log(`[${marque}] ${d.quoi}`);
    console.log(`           ${d.abonnement}`);
    console.log(`           Stripe : ${d.attendu}`);
    console.log(`           base   : ${d.trouve}\n`);
  }
  console.log(
    `${comparees} abonnements comparés, ${divergences.length} divergence(s).`,
  );
  // Un code de sortie non nul rend le script utilisable depuis cron : une
  // divergence non corrigée doit réveiller quelqu'un.
  if (!appliquer) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
