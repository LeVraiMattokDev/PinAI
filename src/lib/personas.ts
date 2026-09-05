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
import { prisma } from "@/lib/prisma";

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

/** Ce qu'on peut montrer au navigateur : jamais le modèle. */
export type PublicPersona = {
  id: string;
  name: string;
  tagline: string | null;
  /** Présentation longue pour la page « Assistants ». */
  description: string | null;
};

function allowed(
  persona: { allowedPlanIds: string[] },
  planId: string | null
) {
  if (persona.allowedPlanIds.length === 0) return true;
  return planId !== null && persona.allowedPlanIds.includes(planId);
}

/** Assistants proposés à un compte, selon son forfait. */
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
export async function catalogueDesAssistants(): Promise<
  (PublicPersona & { plans: string[] })[]
> {
  const [personas, plans] = await Promise.all([
    readPersonas(),
    prisma.plan.findMany({ select: { id: true, name: true } }),
  ]);
  const nom = new Map(plans.map((p) => [p.id, p.name]));

  return personas.map((p) => ({
    id: p.id,
    name: p.name,
    tagline: p.tagline,
    description: p.description,
    // Un forfait supprimé depuis laisserait un identifiant sans nom : on
    // l'écarte plutôt que d'afficher une chaîne technique.
    plans: p.allowedPlanIds
      .map((id) => nom.get(id))
      .filter((n): n is string => Boolean(n)),
  }));
}

export async function availablePersonas(
  planId: string | null
): Promise<PublicPersona[]> {
  const personas = await readPersonas();
  return personas
    .filter((p) => allowed(p, planId))
    .map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
    }));
}

export type ResolvedPersona = {
  id: string | null;
  name: string;
  model: string;
  /** Fournisseur OpenRouter imposé, ou null pour laisser OpenRouter choisir. */
  provider: string | null;
  /** Provider LLM qui reçoit cet échange. */
  llmProvider: LlmProvider;
  temperature: number;
  /** Effort de réflexion demandé au modèle, « auto » pour n'en demander aucun. */
  effort: Effort;
  /** Poids d'un jeton de cet assistant dans le quota. */
  coefficient: number;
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

  const chosen =
    personas.find((p) => p.id === personaId && allowed(p, planId)) ??
    personas.find((p) => p.isDefault && allowed(p, planId)) ??
    personas.find((p) => allowed(p, planId)) ??
    null;

  if (!chosen) {
    return {
      id: null,
      name: "PinAI",
      model: settings.chatModel,
      provider: null,
      llmProvider: llmProvider(),
      temperature: settings.temperature,
      effort: settings.effort,
      coefficient: 1,
      identity: settings.identity,
      memoryInstructions: settings.memoryInstructions,
    };
  }

  const providerLlm = normalizeLlmProvider(chosen.llmProvider);
  return {
    id: chosen.id,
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
    identity: chosen.systemPrompt?.trim() || settings.identity,
    memoryInstructions:
      chosen.memoryInstructions?.trim() || settings.memoryInstructions,
  };
}
