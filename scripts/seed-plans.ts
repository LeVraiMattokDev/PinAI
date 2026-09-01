/**
 * Crée les trois forfaits et les services de la page de statut s'ils
 * n'existent pas encore.
 * Idempotent : relancer le script ne duplique rien et n'écrase pas les
 * forfaits déjà modifiés depuis la console d'administration.
 *
 *   npm run db:seed
 */
import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  ARTICLE_BODY,
  ARTICLE_LEAD,
  ARTICLE_TOC,
  POSTS,
} from "../src/lib/content";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const PLANS = [
  {
    slug: "decouverte",
    name: "Découverte",
    tagline: "Pour essayer, sans carte bancaire.",
    priceMonthlyCents: 0,
    priceYearlyCents: null,
    perLabel: "/ mois",
    perLabelYearly: null,
    tokenQuota: 250_000,
    features: [
      "50 messages par mois",
      "Mémoire persistante incluse",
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
    tokenQuota: 8_000_000,
    features: [
      "Environ 1 500 messages par mois",
      "Réflexion approfondie incluse",
      "Lecture d'images",
      "Historique illimité",
    ],
    badge: "Populaire",
    highlighted: true,
    position: 1,
  },
  {
    slug: "studio",
    name: "Studio",
    tagline: "Pour les équipes.",
    priceMonthlyCents: 3400,
    priceYearlyCents: 2720,
    perLabel: "/ mois / siège",
    perLabelYearly: "/ mois / siège, à l'année",
    tokenQuota: 0,
    features: [
      "Messages illimités",
      "Espaces partagés",
      "Accès API",
      "Support sous 24 h",
    ],
    badge: null,
    highlighted: false,
    position: 2,
  },
];

const SERVICES = [
  { slug: "application-web", name: "Application web", position: 0 },
  { slug: "api", name: "API", position: 1 },
  { slug: "generation", name: "Génération des réponses", position: 2 },
  { slug: "reflexion-approfondie", name: "Réflexion approfondie", position: 3 },
  { slug: "memoire", name: "Mémoire", position: 4 },
];

const MONTHS: Record<string, number> = {
  janvier: 0, février: 1, mars: 2, avril: 3, mai: 4, juin: 5,
  juillet: 6, août: 7, septembre: 8, octobre: 9, novembre: 10, décembre: 11,
};

/** « 28 août 2026 » → Date. */
function parseFrenchDate(text: string) {
  const [day, month, year] = text.trim().split(/\s+/);
  const m = MONTHS[month?.toLowerCase() ?? ""];
  if (m === undefined) return new Date();
  return new Date(Date.UTC(Number(year), m, Number(day), 9));
}

async function main() {
  for (const post of POSTS) {
    const existing = await prisma.blogPost.findUnique({
      where: { slug: post.slug },
    });
    if (existing) {
      console.log(`= article ${post.slug} existe déjà`);
      continue;
    }
    await prisma.blogPost.create({
      data: {
        slug: post.slug,
        tag: post.tag,
        title: post.title,
        excerpt: post.excerpt,
        author: post.author,
        lead: ARTICLE_LEAD,
        body: ARTICLE_BODY.map(([kind, text]) => ({ kind, text })),
        toc: ARTICLE_TOC,
        readingTime: post.readingTime,
        featured: post.featured ?? false,
        publishedAt: parseFrenchDate(post.date),
      },
    });
    console.log(`+ article ${post.slug} créé`);
  }

  for (const service of SERVICES) {
    const existing = await prisma.service.findUnique({
      where: { slug: service.slug },
    });
    if (existing) {
      console.log(`= service ${service.slug} existe déjà`);
      continue;
    }
    await prisma.service.create({ data: service });
    console.log(`+ service ${service.slug} créé`);
  }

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
