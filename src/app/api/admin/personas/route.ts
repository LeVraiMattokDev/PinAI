import { revalidateTag } from "next/cache";
import { z } from "zod";
import { EFFORTS } from "@/lib/effort";
import { requireAdmin } from "@/lib/admin";
import { TAGS } from "@/lib/cache";
import { prisma } from "@/lib/prisma";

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
  llmProvider: z.enum(["openrouter", "salad"]).default("openrouter"),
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

export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const personas = await prisma.persona.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  return Response.json({ personas });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = personaSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Assistant invalide." },
      { status: 400 }
    );
  }

  const clash = await prisma.persona.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (clash) {
    return Response.json(
      { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
      { status: 409 }
    );
  }

  // Un seul assistant par défaut : le nouveau détrône l'ancien. Dans une
  // transaction, sinon une création refusée après le détrônement laisserait
  // l'installation sans aucun assistant par défaut.
  const persona = await prisma.$transaction(async (tx) => {
    if (parsed.data.isDefault) {
      await tx.persona.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.persona.create({ data: parsed.data });
  });
  revalidateTag(TAGS.personas, { expire: 0 });
  return Response.json({ persona }, { status: 201 });
}
