/**
 * Crée les trois forfaits de la maquette s'ils n'existent pas encore.
 * Idempotent : relancer le script ne duplique rien et n'écrase pas les
 * forfaits déjà modifiés depuis la console d'administration.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const PLANS = [
  {
    slug: "decouverte",
    name: "Découverte",
    tagline: "Pour tester sur un tableau.",
    priceMonthlyCents: 0,
    priceYearlyCents: null,
    perLabel: "/ mois",
    perLabelYearly: null,
    messageQuota: 50,
    features: [
      "1 tableau connecté",
      "50 messages rapides par mois",
      "Historique sur 7 jours",
    ],
    badge: null,
    highlighted: false,
    position: 0,
  },
  {
    slug: "atelier",
    name: "Atelier",
    tagline: "Pour un usage régulier et personnel.",
    priceMonthlyCents: 1200,
    priceYearlyCents: 960,
    perLabel: "/ mois",
    perLabelYearly: "/ mois, à l'année",
    messageQuota: 1500,
    features: [
      "10 tableaux connectés",
      "Réflexion approfondie incluse",
      "Quota affiché en %",
      "Exports CSV et Markdown",
    ],
    badge: "Populaire",
    highlighted: true,
    position: 1,
  },
  {
    slug: "studio",
    name: "Studio",
    tagline: "Pour les équipes qui partagent des tableaux.",
    priceMonthlyCents: 3400,
    priceYearlyCents: 2720,
    perLabel: "/ mois / siège",
    perLabelYearly: "/ mois / siège, à l'année",
    messageQuota: 0,
    features: [
      "Tableaux illimités",
      "Espaces partagés",
      "Accès API",
      "Support sous 24 h",
    ],
    badge: null,
    highlighted: false,
    position: 2,
  },
];

async function main() {
  for (const plan of PLANS) {
    const existing = await prisma.plan.findUnique({ where: { slug: plan.slug } });
    if (existing) {
      console.log(`= ${plan.slug} existe déjà, laissé tel quel`);
      continue;
    }
    await prisma.plan.create({ data: plan });
    console.log(`+ ${plan.slug} créé`);
  }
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
