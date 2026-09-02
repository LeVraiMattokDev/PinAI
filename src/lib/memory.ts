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

/** Normalisation commune : accents, ponctuation et casse ne comptent pas. */
function normaliser(texte: string) {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

  const mots = new Set(cible.split(" ").filter((m) => m.length > 3));
  let meilleure: { id: string; content: string; score: number } | null = null;

  for (const note of notes) {
    const n = normaliser(note.content);
    let score = 0;
    if (n === cible) {
      score = 1;
    } else if (mots.size > 0) {
      const siens = new Set(n.split(" ").filter((m) => m.length > 3));
      let communs = 0;
      for (const m of mots) if (siens.has(m)) communs += 1;
      score = communs / mots.size;
    }
    if (!meilleure || score > meilleure.score) {
      meilleure = { id: note.id, content: note.content, score };
    }
  }

  // En dessous de ce seuil, on ne sait pas de quelle note il parle : ne rien
  // effacer vaut mieux qu'effacer la mauvaise.
  if (!meilleure || meilleure.score < 0.6) return null;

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
  const propre = content.trim();
  if (propre.length < 4) return false;

  const existantes = await prisma.userMemory.findMany({
    where: { userId },
    select: { content: true },
  });
  if (isDuplicate(propre, existantes.map((e) => e.content))) return false;

  await addMemory(userId, propre, { key: key ?? null, source: "AI" });
  return true;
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
