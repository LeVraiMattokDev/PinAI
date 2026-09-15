import "server-only";

import { prisma } from "@/lib/prisma";
import {
  complete,
  llmProvider,
  modelForProvider,
  parseJsonObject,
  type LlmProvider,
} from "@/lib/llm";
import { recordUsage } from "@/lib/usage";
import { modelSettings } from "@/lib/cms/model";
import { MEMORY_CONSOLIDATION_PROMPT } from "@/lib/prompt";
import { automaticMemoryCandidate } from "@/lib/memory-quality";
import {
  SEUIL_OUBLI,
  estDoublon,
  normaliser,
  recouvrement,
} from "@/lib/similarite";

/**
 * Mémoire persistante de l'utilisateur.
 *
 * À chaque message, les notes sont relues et injectées dans le prompt système.
 * Après chaque échange, un appel dédié cherche s'il y a quelque chose de
 * durable à retenir. La liste est consolidée quand elle devient trop longue,
 * pour ne pas grignoter le contexte du modèle.
 */

/** Au-delà, on déclenche une consolidation. */
const MAX_NOTES = 60;
const MAX_CHARS = 4000;
/** Une note plus longue que ça est tronquée : ce n'est plus un fait durable. */
const MAX_NOTE_LENGTH = 240;

export type StoredMemory = {
  id: string;
  key: string | null;
  content: string;
  source: "AI" | "USER";
  createdAt: Date;
  updatedAt: Date;
};

type ExtractionResult = { memories?: { key?: string; content?: string }[] };

export async function listMemories(userId: string): Promise<StoredMemory[]> {
  return prisma.userMemory.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
}

/** Notes à injecter dans le prompt système, mémoire désactivée mise à part. */
export async function memoriesForPrompt(userId: string) {
  const settings = await prisma.userSettings.findUnique({ where: { userId } });
  if (settings && !settings.memoryEnabled) return [];

  const notes = await prisma.userMemory.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { key: true, content: true },
  });
  return notes;
}

export async function addMemory(
  userId: string,
  content: string,
  opts: { key?: string | null; source?: "AI" | "USER" } = {}
) {
  return prisma.userMemory.create({
    data: {
      userId,
      content: content.slice(0, MAX_NOTE_LENGTH).trim(),
      key: opts.key?.slice(0, 40).trim() || null,
      source: opts.source ?? "USER",
    },
  });
}

/**
 * Retire la note que le modèle désigne, en la reconnaissant sur le fond.
 *
 * Il ne recopie pas toujours au mot près ce qu'on lui a montré : on cherche
 * donc la note dont les mots recouvrent le mieux la demande, et on refuse
 * en dessous d'un recouvrement franc plutôt que d'effacer la mauvaise.
 *
 * Renvoie le contenu de la note retirée, ou null si aucune ne correspond.
 */
export async function oublierMemoire(
  userId: string,
  texte: string
): Promise<string | null> {
  const cible = normaliser(texte);
  if (cible.length < 4) return null;

  const notes = await prisma.userMemory.findMany({
    where: { userId },
    select: { id: true, content: true },
  });
  if (notes.length === 0) return null;

  let meilleure: { id: string; content: string; score: number } | null = null;

  for (const note of notes) {
    const score = recouvrement(texte, note.content);
    if (!meilleure || score > meilleure.score) {
      meilleure = { id: note.id, content: note.content, score };
    }
  }

  // En dessous de ce seuil, on ne sait pas de quelle note il parle : ne rien
  // effacer vaut mieux qu'effacer la mauvaise.
  if (!meilleure || meilleure.score < SEUIL_OUBLI) return null;

  await prisma.userMemory.delete({ where: { id: meilleure.id } });
  return meilleure.content;
}

/**
 * Ajoute une note venue du modèle, sauf si elle redit ce qui est déjà là.
 *
 * Le modèle réécrit volontiers la même chose d'un message à l'autre — « il
 * s'appelle Mathys » reviendrait à chaque échange. Renvoie true si la note a
 * bien été retenue.
 */
export async function addMemoryIfNew(
  userId: string,
  content: string,
  key?: string | null
): Promise<boolean> {
  const propre = automaticMemoryCandidate(content);
  if (!propre) return false;

  const existantes = await prisma.userMemory.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, content: true, source: true },
  });
  if (estDoublon(propre, existantes.map((e) => e.content))) {
    await dedupeAutomaticMemories(userId, existantes);
    return false;
  }

  await addMemory(userId, propre, { key: key ?? null, source: "AI" });
  await dedupeAutomaticMemories(userId);
  return true;
}

/**
 * Ajoute d'un seul tenant les notes d'un import.
 *
 * `addMemoryIfNew` relit toutes les notes du compte à chaque appel : sur les
 * quatre cents notes qu'un import peut produire, cela faisait plus d'un
 * millier de requêtes séquentielles dans une seule requête HTTP. Le contrôle
 * de doublon étant purement local, la liste connue se tient à jour en mémoire
 * et la base n'est touchée qu'une fois à la lecture, une fois à l'écriture.
 *
 * Renvoie le nombre de notes réellement retenues.
 */
export async function addImportedMemories(
  userId: string,
  notes: { content: string; key?: string | null }[],
): Promise<number> {
  const existantes = await prisma.userMemory.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, content: true, source: true },
  });
  const connues = existantes.map((note) => note.content);
  const aCreer: { userId: string; content: string; key: string | null; source: "AI" }[] = [];

  for (const note of notes) {
    const propre = automaticMemoryCandidate(note.content);
    if (!propre) continue;
    if (estDoublon(propre, connues)) continue;
    connues.push(propre);
    aCreer.push({
      userId,
      content: propre.slice(0, MAX_NOTE_LENGTH).trim(),
      key: note.key?.slice(0, 40).trim() || null,
      source: "AI",
    });
  }

  if (aCreer.length === 0) {
    await dedupeAutomaticMemories(userId, existantes);
    return 0;
  }
  await prisma.userMemory.createMany({ data: aCreer });
  await dedupeAutomaticMemories(userId);
  return aCreer.length;
}

/**
 * Supprime les répétitions automatiques déjà présentes, en gardant la version
 * la plus récente. Les notes écrites par l'utilisateur ne sont jamais
 * modifiées silencieusement : elles restent sa source de vérité.
 */
async function dedupeAutomaticMemories(
  userId: string,
  known?: { id: string; content: string; source: "AI" | "USER" }[],
) {
  const notes = known ?? await prisma.userMemory.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, content: true, source: true },
  });
  const retained: string[] = [];
  const redundant: string[] = [];

  for (const note of notes) {
    if (note.source !== "AI") continue;
    if (estDoublon(note.content, retained)) redundant.push(note.id);
    else retained.push(note.content);
  }

  if (redundant.length === 0) return 0;
  const result = await prisma.userMemory.deleteMany({
    where: { userId, id: { in: redundant }, source: "AI" },
  });
  return result.count;
}

export async function updateMemory(
  userId: string,
  id: string,
  content: string
) {
  // updateMany plutôt que update : garantit qu'on ne touche qu'aux notes du
  // propriétaire, même si l'identifiant vient du client.
  const res = await prisma.userMemory.updateMany({
    where: { id, userId },
    data: { content: content.slice(0, MAX_NOTE_LENGTH).trim(), source: "USER" },
  });
  return res.count > 0;
}

export async function deleteMemory(userId: string, id: string) {
  const res = await prisma.userMemory.deleteMany({ where: { id, userId } });
  return res.count > 0;
}

export async function clearMemories(userId: string) {
  const res = await prisma.userMemory.deleteMany({ where: { userId } });
  return res.count;
}

/**
 * Réécrit la mémoire en une liste plus courte quand elle dépasse les seuils.
 * Les notes écrites à la main par l'utilisateur sont conservées telles quelles.
 */
export async function consolidateIfNeeded(
  userId: string,
  providerLlm: LlmProvider = llmProvider(),
): Promise<boolean> {
  const notes = await prisma.userMemory.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  const totalChars = notes.reduce((n, m) => n + m.content.length, 0);
  if (notes.length <= MAX_NOTES && totalChars <= MAX_CHARS) return false;

  const auto = notes.filter((n) => n.source === "AI");
  if (auto.length < 2) return false;

  const model = await modelSettings();
  // La consolidation déclenchée après un chat reste sur le même provider que
  // cet assistant. L'import indépendant, lui, garde le repli global.
  const utilityModel = modelForProvider(
    model.utilityModel,
    true,
    providerLlm,
  );
  const { text: raw, usage } = await complete({
    llmProvider: providerLlm,
    model: utilityModel,
    temperature: 0,
    // Trier des notes ne demande pas de réflexion longue, et le brouillon du
    // modèle mange le budget de `maxTokens` avant d'arriver au JSON attendu :
    // le budget couvre les deux, il est donc large.
    effort: model.effort,
    maxTokens: 4000,
    messages: [
      { role: "system", content: MEMORY_CONSOLIDATION_PROMPT },
      {
        role: "user",
        content: auto
          .map((n) => (n.key ? `- ${n.key} : ${n.content}` : `- ${n.content}`))
          .join("\n"),
      },
    ],
  });

  await recordUsage(userId, "MEMORY", utilityModel, usage);

  const parsed = parseJsonObject<ExtractionResult>(raw);
  const rewritten = (parsed?.memories ?? [])
    .map((m) => ({
      key: typeof m.key === "string" ? m.key.slice(0, 40) : null,
      content:
        typeof m.content === "string"
          ? m.content.trim().slice(0, MAX_NOTE_LENGTH)
          : "",
    }))
    .filter((m) => m.content.length > 3);

  // Si la consolidation échoue ou ne réduit rien, on ne touche à rien : mieux
  // vaut une mémoire trop longue qu'une mémoire perdue.
  if (rewritten.length === 0 || rewritten.length >= auto.length) return false;

  await prisma.$transaction([
    prisma.userMemory.deleteMany({ where: { userId, source: "AI" } }),
    prisma.userMemory.createMany({
      data: rewritten.map((m) => ({
        userId,
        key: m.key,
        content: m.content,
        source: "AI" as const,
      })),
    }),
  ]);

  return true;
}
