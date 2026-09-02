import "server-only";

import { prisma } from "@/lib/prisma";
import { complete, parseJsonObject } from "@/lib/openrouter";
import { recordUsage } from "@/lib/usage";
import { modelSettings } from "@/lib/cms/model";
import { MEMORY_CONSOLIDATION_PROMPT } from "@/lib/prompt";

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

/** Deux notes se ressemblent-elles au point d'être redondantes ? */
function isDuplicate(candidate: string, existing: string[]) {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]/g, "")
      .trim();

  const c = norm(candidate);
  if (!c) return true;

  return existing.some((e) => {
    const n = norm(e);
    if (n === c) return true;
    // Recouvrement lexical : évite d'empiler dix reformulations du même fait.
    const cw = new Set(c.split(/\s+/).filter((w) => w.length > 3));
    const nw = new Set(n.split(/\s+/).filter((w) => w.length > 3));
    if (cw.size === 0) return false;
    let shared = 0;
    for (const w of cw) if (nw.has(w)) shared += 1;
    return shared / cw.size > 0.7;
  });
}

/**
 * Cherche dans un échange ce qui mérite d'être retenu et l'enregistre.
 *
 * Appelée après la réponse du modèle, sans bloquer l'utilisateur : une erreur
 * ici ne doit jamais faire échouer la conversation.
 */
export async function extractMemories(
  userId: string,
  userText: string,
  assistantText: string
): Promise<number> {
  const settings = await prisma.userSettings.findUnique({ where: { userId } });
  if (settings && !settings.memoryEnabled) return 0;

  const existing = await prisma.userMemory.findMany({
    where: { userId },
    select: { content: true },
  });
  const existingContents = existing.map((e) => e.content);

  const model = await modelSettings();
  const { text: raw, usage } = await complete({
    model: model.utilityModel,
    temperature: 0,
    // Large : la réflexion du modèle se prend sur ce budget avant le JSON,
    // et un JSON tronqué est illisible — donc rien d'enregistré.
    maxTokens: 2000,
    messages: [
      { role: "system", content: model.memoryExtraction },
      {
        role: "user",
        content: [
          "Notes déjà connues :",
          existingContents.length
            ? existingContents.map((c) => `- ${c}`).join("\n")
            : "(aucune)",
          "",
          "Message de l'utilisateur :",
          userText.slice(0, 4000),
          "",
          "Réponse de l'assistant :",
          assistantText.slice(0, 2000),
        ].join("\n"),
      },
    ],
  });

  await recordUsage(userId, "MEMORY", model.utilityModel, usage);

  const parsed = parseJsonObject<ExtractionResult>(raw);
  // Une extraction qui échoue ne dit rien : l'assistant affirme pourtant avoir
  // retenu, et rien n'est enregistré. On veut voir ce que le modèle a rendu.
  if (!parsed) {
    console.error(
      "Extraction de mémoire : réponse illisible du modèle —",
      raw.slice(0, 300) || "(vide)"
    );
  }
  const candidates = (parsed?.memories ?? [])
    .map((m) => ({
      key: typeof m.key === "string" ? m.key : null,
      content: typeof m.content === "string" ? m.content.trim() : "",
    }))
    .filter((m) => m.content.length > 3)
    .slice(0, 3);

  const accepted: typeof candidates = [];
  const seen = [...existingContents];
  for (const cand of candidates) {
    if (isDuplicate(cand.content, seen)) continue;
    accepted.push(cand);
    seen.push(cand.content);
  }

  if (accepted.length > 0) {
    await prisma.userMemory.createMany({
      data: accepted.map((m) => ({
        userId,
        key: m.key?.slice(0, 40) || null,
        content: m.content.slice(0, MAX_NOTE_LENGTH),
        source: "AI" as const,
      })),
    });
  }

  await consolidateIfNeeded(userId);
  return accepted.length;
}

/**
 * Réécrit la mémoire en une liste plus courte quand elle dépasse les seuils.
 * Les notes écrites à la main par l'utilisateur sont conservées telles quelles.
 */
export async function consolidateIfNeeded(userId: string): Promise<boolean> {
  const notes = await prisma.userMemory.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  const totalChars = notes.reduce((n, m) => n + m.content.length, 0);
  if (notes.length <= MAX_NOTES && totalChars <= MAX_CHARS) return false;

  const auto = notes.filter((n) => n.source === "AI");
  if (auto.length < 2) return false;

  const model = await modelSettings();
  const { text: raw, usage } = await complete({
    model: model.utilityModel,
    temperature: 0,
    maxTokens: 1500,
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

  await recordUsage(userId, "MEMORY", model.utilityModel, usage);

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
