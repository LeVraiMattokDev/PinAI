import "server-only";

import { unstable_cache } from "next/cache";
import { TAGS } from "@/lib/cache";
import { modelSettings } from "@/lib/cms/model";
import { prisma } from "@/lib/prisma";

/**
 * Catalogue d'assistants.
 *
 * Chaque entrée associe un nom public à un modèle OpenRouter et, si on le
 * souhaite, à ses propres consignes. Le nom du modèle ne quitte jamais le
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
  supportsReasoning: boolean;
};

function allowed(
  persona: { allowedPlanIds: string[] },
  planId: string | null
) {
  if (persona.allowedPlanIds.length === 0) return true;
  return planId !== null && persona.allowedPlanIds.includes(planId);
}

/** Assistants proposés à un compte, selon son forfait. */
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
      supportsReasoning: p.supportsReasoning,
    }));
}

export type ResolvedPersona = {
  id: string | null;
  name: string;
  model: string;
  temperature: number;
  identity: string;
  memoryInstructions: string;
  supportsReasoning: boolean;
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
      temperature: settings.temperature,
      identity: settings.identity,
      memoryInstructions: settings.memoryInstructions,
      supportsReasoning: true,
    };
  }

  return {
    id: chosen.id,
    name: chosen.name,
    model: chosen.model,
    temperature: chosen.temperature ?? settings.temperature,
    identity: chosen.systemPrompt?.trim() || settings.identity,
    memoryInstructions:
      chosen.memoryInstructions?.trim() || settings.memoryInstructions,
    supportsReasoning: chosen.supportsReasoning,
  };
}
