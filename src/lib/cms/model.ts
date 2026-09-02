import "server-only";

import { getDoc } from "@/lib/cms/content";
import { DEFAULT_MODEL, UTILITY_MODEL } from "@/lib/openrouter";
import {
  IDENTITY_PROMPT,
  MEMORY_IMPORT_INVITE,
  MEMORY_IMPORT_PROMPT,
  MEMORY_INSTRUCTIONS,
} from "@/lib/prompt";

type ModelDoc = {
  chatModel: string;
  utilityModel: string;
  temperature: string;
  identity: string;
  memoryInstructions: string;
  importInvite: string;
  importPrompt: string;
};

export type ModelSettings = {
  chatModel: string;
  utilityModel: string;
  temperature: number;
  identity: string;
  memoryInstructions: string;
  /** Le texte que l'utilisateur copie pour interroger son autre assistant. */
  importInvite: string;
  /** Ce qui transforme le texte collé en notes de mémoire. */
  importPrompt: string;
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
    importInvite: d.importInvite?.trim() || MEMORY_IMPORT_INVITE,
    importPrompt: d.importPrompt?.trim() || MEMORY_IMPORT_PROMPT,
  };
}
