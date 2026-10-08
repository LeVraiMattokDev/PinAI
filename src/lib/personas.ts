import "server-only";

import { unstable_cache } from "next/cache";
import { TAGS } from "@/lib/cache";
import { modelSettings } from "@/lib/cms/model";
import { estEffort, type Effort } from "@/lib/effort";
import {
  llmProvider,
  modelForProvider,
  normalizeLlmProvider,
  type LlmProvider,
} from "@/lib/llm";
import { tarifePourLAPI } from "@/lib/credits-rules";
import { autorise, choisirAssistant, identiteComposee } from "@/lib/personas-rules";
import { REGLES_INVARIABLES } from "@/lib/prompt";
import { prisma } from "@/lib/prisma";
import type { Langue } from "@/lib/langue-rules";
import { texteEnLangue } from "@/lib/textes-base-rules";

/**
 * Catalogue d'assistants.
 *
 * Chaque entrée associe un nom public à un modèle et, si on le souhaite, à
 * ses propres consignes. Le nom du modèle ne quitte jamais le
 * serveur : c'est la raison d'être de cette indirection.
 */

const readPersonas = unstable_cache(
  async () =>
    prisma.persona.findMany({
      where: { isPublic: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    }),
  ["personas-public"],
  { tags: [TAGS.personas] }
);

/**
 * Quel assistant chaque forfait met en avant.
 *
 * Lu à part du catalogue, et mis en cache sur l'étiquette des forfaits : c'est
 * là que la valeur change, et la résolution d'assistant est sur le chemin de
 * chaque message.
 */
const lireDefautsDesForfaits = unstable_cache(
  async () => {
    const plans = await prisma.plan.findMany({
      where: { defaultPersonaId: { not: null } },
      select: { id: true, defaultPersonaId: true },
    });
    return Object.fromEntries(
      plans.map((p) => [p.id, p.defaultPersonaId as string])
    );
  },
  ["plans-default-persona"],
  { tags: [TAGS.plans] }
);

async function defautDuForfait(planId: string | null) {
  if (!planId) return null;
  return (await lireDefautsDesForfaits())[planId] ?? null;
}

/** Ce qu'on peut montrer au navigateur : jamais le modèle. */
export type PublicPersona = {
  /** Identifiant interne. Ne sort plus à l'API, qui annonce le slug. */
  id: string;
  /** Le nom public : « rabbit-1 ». C'est ce qu'on passe dans assistant_id. */
  slug: string;
  name: string;
  tagline: string | null;
  /** Présentation longue pour la page « Assistants ». */
  description: string | null;
  /** Capacité publique, sans révéler le fournisseur ni le modèle. */
  supportsWebSearch?: boolean;
};

/**
 * Ce que la page « Assistants » montre en plus du texte.
 *
 * Le coefficient sort ici, pas le modèle : il est déjà énoncé en toutes
 * lettres dans les descriptions (« quatre fois moins gourmand »), et c'est la
 * seule grandeur qui permette de comparer trois assistants d'un coup d'œil.
 * L'identifiant du modèle, lui, ne quitte jamais le serveur.
 */
export type AssistantDuCatalogue = PublicPersona & {
  plans: string[];
  coefficient: number;
  parDefaut: boolean;
};

/**
 * Le catalogue public, restrictions comprises.
 *
 * `availablePersonas` sert le chat : elle ne rend que ce que le compte peut
 * choisir. La page Assistants, elle, montre tout, y compris ce qui demande un
 * forfait — un assistant qu'on ne peut pas encore prendre reste une raison de
 * changer d'offre, alors que le cacher n'en donne aucune.
 *
 * Les forfaits sont nommés, jamais désignés par leur identifiant : c'est un
 * texte destiné à être lu.
 */
export async function catalogueDesAssistants(langue: Langue = "fr"): Promise<AssistantDuCatalogue[]> {
  const [personas, plans] = await Promise.all([
    readPersonas(),
    prisma.plan.findMany({ select: { id: true, name: true } }),
  ]);
  const nom = new Map(plans.map((p) => [p.id, p.name]));

  return personas.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    tagline: texteEnLangue(p.tagline, p.taglineEn, langue),
    description: texteEnLangue(p.description, p.descriptionEn, langue),
    supportsWebSearch: normalizeLlmProvider(p.llmProvider) === "openrouter",
    // Un forfait supprimé depuis laisserait un identifiant sans nom : on
    // l'écarte plutôt que d'afficher une chaîne technique.
    plans: p.allowedPlanIds
      .map((id) => nom.get(id))
      .filter((n): n is string => Boolean(n)),
    coefficient: p.coefficient,
    parDefaut: p.isDefault,
  }));
}

/**
 * Ce qu'un compte peut choisir.
 *
 * `tarifesSeulement` sert la bourse des crédits : un assistant sans tarif est
 * refusé par `/v1/responses`, et l'annoncer quand même donnait un catalogue
 * qui promettait des assistants tous injoignables. Le chat, lui, se paie au
 * forfait et ignore ces prix.
 */
export async function availablePersonas(
  planId: string | null,
  options: { tarifesSeulement?: boolean; langue?: Langue } = {}
): Promise<PublicPersona[]> {
  const langue = options.langue ?? "fr";
  const personas = await readPersonas();
  const defaut = await defautDuForfait(planId);
  return personas
    .filter((p) => autorise(p, planId) || p.id === defaut)
    .filter((p) => !options.tarifesSeulement || tarifePourLAPI(p))
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      tagline: texteEnLangue(p.tagline, p.taglineEn, langue),
      description: texteEnLangue(p.description, p.descriptionEn, langue),
      supportsWebSearch: normalizeLlmProvider(p.llmProvider) === "openrouter",
    }));
}

/**
 * L'assistant sur lequel une conversation neuve doit s'ouvrir.
 *
 * Le navigateur en a besoin : sans lui, le sélecteur retombait sur le premier
 * assistant du catalogue — c'est-à-dire sur l'ordre d'affichage —, il envoyait
 * ce choix au serveur comme s'il venait de l'utilisateur, et la résolution
 * côté serveur n'atteignait jamais sa branche « par défaut ». Le réglage
 * existait, il n'agissait pas.
 */
export async function assistantParDefaut(
  planId: string | null
): Promise<string | null> {
  const personas = await readPersonas();
  const choisi = choisirAssistant(
    personas,
    null,
    planId,
    await defautDuForfait(planId)
  );
  return choisi?.id ?? null;
}

export type ResolvedPersona = {
  id: string | null;
  /** Le nom public de l'assistant, ou null s'il n'y en a aucun. */
  slug: string | null;
  name: string;
  model: string;
  /** Fournisseur OpenRouter imposé, ou null pour laisser OpenRouter choisir. */
  provider: string | null;
  /** Provider LLM qui reçoit cet échange. */
  llmProvider: LlmProvider;
  temperature: number;
  /** Effort de réflexion demandé au modèle, « auto » pour n'en demander aucun. */
  effort: Effort;
  /** Le modèle lit-il les images ? PinBot n'en pilote l'écran qu'à cette condition. */
  vision: boolean;
  /** Poids d'un jeton de cet assistant dans le quota. */
  coefficient: number;
  /** Tarif API, en micro-euros par million de jetons. Zéro : non facturable. */
  prixEntreeMicros: number;
  prixSortieMicros: number;
  identity: string;
  memoryInstructions: string;
};

/**
 * Réglages effectifs pour une conversation.
 *
 * Un champ vide sur l'assistant retombe sur le document « Modèle et prompts »,
 * qui retombe lui-même sur les valeurs livrées avec l'application. Aucun
 * assistant défini, ou un choix interdit : on utilise le défaut global, jamais
 * une erreur — une conversation ne doit pas casser parce qu'un assistant a été
 * supprimé.
 */
export async function resolvePersona(
  personaId: string | null,
  planId: string | null
): Promise<ResolvedPersona> {
  const settings = await modelSettings();
  const personas = await readPersonas();

  const chosen = choisirAssistant(
    personas,
    personaId,
    planId,
    await defautDuForfait(planId)
  );

  if (!chosen) {
    return {
      id: null,
      slug: null,
      name: "PinAI",
      model: settings.chatModel,
      provider: null,
      llmProvider: llmProvider(),
      temperature: settings.temperature,
      effort: settings.effort,
      vision: false,
      coefficient: 1,
      // Aucun assistant résolu : rien à facturer à l'API, qui refusera.
      prixEntreeMicros: 0,
      prixSortieMicros: 0,
      identity: settings.identity,
      memoryInstructions: settings.memoryInstructions,
    };
  }

  const providerLlm = normalizeLlmProvider(chosen.llmProvider);
  return {
    id: chosen.id,
    slug: chosen.slug,
    name: chosen.name,
    // SaladCloud sert le modèle attaché à son Gateway : le catalogue OpenRouter
    // et sa contrainte de fournisseur restent inchangés quand OpenRouter est
    // actif, mais ne deviennent pas une fausse sélection multi-modèle ici.
    model: modelForProvider(chosen.model, false, providerLlm),
    provider: providerLlm === "openrouter" ? chosen.provider?.trim() || null : null,
    llmProvider: providerLlm,
    temperature: chosen.temperature ?? settings.temperature,
    // Un assistant qui ne dit rien suit le réglage global : c'est la même
    // règle que pour la température et les prompts.
    effort: estEffort(chosen.effort) ? chosen.effort : settings.effort,
    coefficient: chosen.coefficient,
    vision: chosen.vision,
    prixEntreeMicros: chosen.prixEntreeMicros,
    prixSortieMicros: chosen.prixSortieMicros,
    identity: identiteComposee(
      settings.identity,
      chosen.systemPrompt,
      REGLES_INVARIABLES,
    ),
    memoryInstructions:
      chosen.memoryInstructions?.trim() || settings.memoryInstructions,
  };
}
