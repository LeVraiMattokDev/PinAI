import "server-only";

import { getDoc } from "@/lib/cms/content";
import { DEFAULT_MODEL, UTILITY_MODEL } from "@/lib/openrouter";
import {
  DEEP_THINK_PROMPT,
  IDENTITY_PROMPT,
  MEMORY_EXTRACTION_PROMPT,
  MEMORY_INSTRUCTIONS,
} from "@/lib/prompt";

type ModelDoc = {
  chatModel: string;
  utilityModel: string;
  temperature: string;
  identity: string;
  memoryInstructions: string;
  deepThink: string;
  memoryExtraction: string;
};

export type ModelSettings = {
  chatModel: string;
  utilityModel: string;
  temperature: number;
  identity: string;
  memoryInstructions: string;
  deepThink: string;
  memoryExtraction: string;
};

/**
 * Réglages effectifs du modèle : ce qui est saisi dans la console l'emporte,
 * sinon les variables d'environnement, sinon les valeurs livrées avec
 * l'application. Un champ laissé vide n'écrase donc jamais rien.
 */
export async function modelSettings(): Promise<ModelSettings> {
  const d = await getDoc<ModelDoc>("model");

  const chatModel = d.chatModel?.trim() || DEFAULT_MODEL;
  const temperature = Number(String(d.temperature ?? "").replace(",", "."));

  return {
    chatModel,
    utilityModel: d.utilityModel?.trim() || UTILITY_MODEL,
    temperature: Number.isFinite(temperature) && d.temperature?.trim()
      ? Math.min(2, Math.max(0, temperature))
      : 0.7,
    identity: d.identity?.trim() || IDENTITY_PROMPT,
    memoryInstructions: d.memoryInstructions?.trim() || MEMORY_INSTRUCTIONS,
    deepThink: d.deepThink?.trim() || DEEP_THINK_PROMPT,
    memoryExtraction: d.memoryExtraction?.trim() || MEMORY_EXTRACTION_PROMPT,
  };
}
