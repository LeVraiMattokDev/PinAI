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
import { IDENTITY_PROMPT } from "../src/lib/prompt";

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
    budgetMensuelCents: 8,
    features: [
      "De quoi essayer sans se presser",
      "Mémoire persistante incluse",
      "Historique conservé",
    ],
    badge: null,
    highlighted: false,
    // Le forfait qui s'applique aux comptes sans abonnement. Sans lui, leur
    // quota ne se réglerait que par variable d'environnement.
    isFree: true,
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
    budgetMensuelCents: 1_044,
    features: [
      "Usage quotidien confortable",
      "Lecture de documents et d'images",
      "Lecture d'images",
      "Historique illimité",
    ],
    badge: "Populaire",
    highlighted: true,
    // Le tarif étudiant vaut sur les premiers paliers payants, pas sur les
    // suivants : c'est là que la remise change une décision d'achat, et là
    // qu'elle coûte le moins en valeur absolue.
    etudiantEligible: true,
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
    budgetMensuelCents: 0,
    features: [
      "Usage sans limite",
      "Support sous 24 h",
    ],
    badge: null,
    highlighted: false,
    position: 2,
  },
];

/**
 * Deux assistants, pour montrer les deux axes : un nom public découplé du
 * modèle, et un prompt propre à chaque nom. Le second garde les règles
 * d'identité — sans elles, il révélerait le modèle sous-jacent.
 */
const DEFAULT_PERSONA_PROVIDER = process.env.LLM_PROVIDER?.trim().toLowerCase() || "openrouter";
if (!["openrouter", "salad", "runpod"].includes(DEFAULT_PERSONA_PROVIDER)) {
  throw new Error('LLM_PROVIDER doit être "openrouter", "salad" ou "runpod".');
}
const DEFAULT_PERSONA_MODEL = DEFAULT_PERSONA_PROVIDER === "salad"
  ? process.env.SALAD_MODEL?.trim() || "vllm"
  : DEFAULT_PERSONA_PROVIDER === "runpod"
    ? process.env.RUNPOD_MODEL?.trim()
    : process.env.OPENROUTER_MODEL?.trim() || "z-ai/glm-5.3-flash";
if (!DEFAULT_PERSONA_MODEL) {
  throw new Error("RUNPOD_MODEL doit désigner le modèle servi avant de créer les assistants RunPod.");
}

const PERSONAS = [
  {
    slug: "pinai",
    name: "PinAI",
    tagline: "L'assistant complet, pour tout type de demande.",
    description:
      "Le plus polyvalent : il tient une conversation longue sans perdre le fil, lit vos documents et vos captures d'écran, et retient ce qui vous concerne d'une fois sur l'autre.",
    llmProvider: DEFAULT_PERSONA_PROVIDER,
    model: DEFAULT_PERSONA_MODEL,
    temperature: null,
    systemPrompt: null,
    memoryInstructions: null,
    isDefault: true,
    position: 0,
  },
  {
    slug: "pinai-concis",
    name: "PinAI Concis",
    tagline: "Va droit au but. Trois phrases maximum, sauf demande contraire.",
    description:
      "Pour les questions dont vous connaissez déjà le terrain : il répond en trois phrases, sans introduction ni récapitulatif, et développe seulement si vous le lui demandez.",
    llmProvider: DEFAULT_PERSONA_PROVIDER,
    model: DEFAULT_PERSONA_MODEL,
    temperature: 0.3,
    systemPrompt: `${IDENTITY_PROMPT}

# Concision
Tu réponds en trois phrases au maximum, sauf si l'utilisateur demande
explicitement du détail. Pas d'introduction, pas de récapitulatif final, pas de
liste à puces quand une phrase suffit. Si la question appelle vraiment un long
développement, dis-le en une phrase et propose de développer.`,
    memoryInstructions: null,
    isDefault: false,
    position: 1,
  },
];

const SERVICES = [
  { slug: "application-web", name: "Application web", position: 0 },
  { slug: "generation", name: "Génération des réponses", position: 1 },
  { slug: "memoire", name: "Mémoire", position: 2 },
];

async function main() {
  for (const persona of PERSONAS) {
    const existing = await prisma.persona.findUnique({
      where: { slug: persona.slug },
    });
    if (existing) {
      console.log(`= assistant ${persona.slug} existe déjà`);
      continue;
    }
    await prisma.persona.create({ data: persona });
    console.log(`+ assistant ${persona.slug} créé`);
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
