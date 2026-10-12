import { z } from "zod";
import { EFFORTS } from "@/lib/effort";

export const personaSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Le slug n'accepte que minuscules, chiffres et tirets."),
  name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(600).nullable().optional(),
  /// Versions anglaises, montrées aux visiteurs qui lisent le site en anglais.
  taglineEn: z.string().trim().max(160).nullable().optional(),
  descriptionEn: z.string().trim().max(600).nullable().optional(),
  llmProvider: z.enum(["openrouter", "salad", "runpod", "anthropic"]).default("openrouter"),
  model: z.string().trim().min(3).max(120),
  provider: z.string().trim().max(40).nullable().optional(),
  temperature: z.number().min(0).max(2).nullable().optional(),
  /// Effort de réflexion imposé à cet assistant. Nul, c'est le réglage du
  /// document « Modèle et prompts » qui s'applique.
  effort: z.enum(EFFORTS).nullable().optional(),
  /// Poids d'un jeton de cet assistant dans le quota.
  coefficient: z.number().min(0).max(50).default(1),
  systemPrompt: z.string().trim().max(20_000).nullable().optional(),
  memoryInstructions: z.string().trim().max(20_000).nullable().optional(),
  isDefault: z.boolean().default(false),
  /// Le modèle lit-il les images ? Décide si PinBot peut piloter l'écran.
  vision: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  position: z.number().int().min(0).max(999).default(0),
  allowedPlanIds: z.array(z.string().min(1)).max(20).default([]),
  /// Tarif public de l'API, en micro-euros par million de jetons. Les deux
  /// doivent être posés pour que l'assistant soit proposé à l'API : tarifé en
  /// entrée seulement, il serait facturé à moitié, et la sortie est la partie
  /// chère. Plafond à 100 € le million, au-delà c'est une faute de frappe.
  prixEntreeMicros: z.number().int().min(0).max(100_000_000).default(0),
  prixSortieMicros: z.number().int().min(0).max(100_000_000).default(0),
});
