import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { extractMemories, memoriesForPrompt } from "@/lib/memory";
import {
  type ChatMessage,
  type ContentPart,
  complete,
  streamChat,
} from "@/lib/openrouter";
import { prisma } from "@/lib/prisma";
import { TITLE_PROMPT, buildSystemPrompt } from "@/lib/prompt";
import { quotaFor, recordUsage } from "@/lib/usage";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { modelSettings } from "@/lib/cms/model";
import { resolvePersona } from "@/lib/personas";

/** Nombre de messages d'historique renvoyés au modèle. */
const HISTORY_LIMIT = 40;
/**
 * Garde-fous sur les images jointes. Elles sont stockées en base : deux
 * images d'un mégaoctet par message suffisent largement pour la vision, et
 * gardent la table `messages` d'une taille raisonnable. Le navigateur
 * compresse avant l'envoi, ces bornes ne sont qu'un filet de sécurité.
 */
const MAX_IMAGES = 2;
const MAX_IMAGE_CHARS = 1_400_000; // ~1 Mo une fois encodé en base64

const schema = z.object({
  // Nul pour une conversation qui n'existe pas encore : c'est l'état du client
  // au tout premier message, et il l'envoie tel quel.
  conversationId: z.string().min(1).nullable().optional(),
  /// Assistant choisi. Ignoré si la conversation en a déjà un.
  personaId: z.string().min(1).nullable().optional(),
  content: z
    .string()
    .trim()
    .min(1, "Le message est vide.")
    .max(20_000, "Le message dépasse 20 000 caractères."),
  images: z
    .array(z.string().max(MAX_IMAGE_CHARS))
    .max(MAX_IMAGES)
    .optional()
    .default([]),
  deepThink: z.boolean().optional().default(false),
});

/** Un message stocké devient un message OpenRouter, images comprises. */
function toChatMessage(m: {
  role: "USER" | "ASSISTANT";
  content: string;
  images: string[];
}): ChatMessage {
  if (m.role === "ASSISTANT" || m.images.length === 0) {
    return {
      role: m.role === "USER" ? "user" : "assistant",
      content: m.content,
    };
  }
  const parts: ContentPart[] = [{ type: "text", text: m.content }];
  for (const url of m.images) {
    parts.push({ type: "image_url", image_url: { url } });
  }
  return { role: "user", content: parts };
}

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  // Garde-fou court : le quota mensuel protège le budget, celui-ci protège
  // le serveur d'une boucle emballée.
  const verdict = rateLimit(`chat:${userId}`, 20, 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(
      verdict,
      "Vous envoyez des messages trop vite. Patientez quelques secondes."
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Requête invalide." },
      { status: 400 }
    );
  }
  const { content, images, deepThink } = parsed.data;

  // ─── Quota ───────────────────────────────────────────────────────────────
  // On ne dit jamais combien de tokens : seulement que le forfait est atteint.
  const quota = await quotaFor(userId);
  if (quota.exceeded) {
    return Response.json(
      {
        error:
          "Vous avez atteint la limite incluse dans votre forfait pour ce mois-ci. Elle se remet à zéro le 1er du mois prochain.",
        code: "QUOTA_EXCEEDED",
      },
      { status: 402 }
    );
  }

  // ─── Conversation ────────────────────────────────────────────────────────
  let conversation = parsed.data.conversationId
    ? await prisma.conversation.findFirst({
        where: { id: parsed.data.conversationId, userId },
      })
    : null;

  if (parsed.data.conversationId && !conversation) {
    return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  }
  // Le forfait détermine les assistants accessibles.
  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { planId: true },
  });

  // Un fil garde son assistant : changer d'assistant en cours de route
  // reviendrait à changer d'interlocuteur au milieu d'une conversation.
  const persona = await resolvePersona(
    conversation?.personaId ?? parsed.data.personaId ?? null,
    account?.planId ?? null
  );

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: { userId, personaId: persona.id },
    });
  }
  const conversationId = conversation.id;
  const needsTitle = conversation.title === "Nouvelle conversation";
  // Nom distinct de la variable qui accumule le texte du raisonnement.
  const useReasoning = deepThink && persona.supportsReasoning;

  await prisma.message.create({
    data: { conversationId, role: "USER", content, images, deepThink },
  });

  // ─── Contexte envoyé au modèle ───────────────────────────────────────────
  const history = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
    select: { role: true, content: true, images: true },
  });
  history.reverse();

  const [memories, model] = await Promise.all([
    memoriesForPrompt(userId),
    modelSettings(),
  ]);
  const system = buildSystemPrompt(
    memories,
    persona.identity,
    persona.memoryInstructions
  );

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    ...(useReasoning
      ? [{ role: "system" as const, content: model.deepThink }]
      : []),
    ...history.map(toChatMessage),
  ];

  // ─── Réponse streamée ────────────────────────────────────────────────────
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      let answer = "";

      try {
        send({ type: "meta", conversationId });

        for await (const chunk of streamChat({
          messages,
          model: persona.model,
          temperature: persona.temperature,
          reasoning: useReasoning,
          signal: request.signal,
        })) {
          if (chunk.type === "usage") {
            await recordUsage(userId, "CHAT", persona.model, chunk.usage);
            continue; // le décompte ne descend pas jusqu'au navigateur
          }
          // Le raisonnement ne quitte pas le serveur. Le modèle en produit
          // même quand on ne le demande pas, et c'est un brouillon : il dit
          // parfois le contraire de la réponse, et n'a pas à être lu comme
          // une parole de PinAI. La réflexion approfondie change la qualité
          // de la réponse, pas ce qui s'affiche.
          if (chunk.type === "reasoning") continue;
          answer += chunk.value;
          send(chunk);
        }

        const saved = await prisma.message.create({
          data: {
            conversationId,
            role: "ASSISTANT",
            content: answer,
            reasoning: null,
            deepThink,
          },
          select: { id: true },
        });
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        });

        send({ type: "saved", messageId: saved.id });

        // Titrage et mémoire : après la réponse, jamais bloquants pour elle.
        let title: string | null = null;
        if (needsTitle) {
          title = await autoTitle(userId, content, model.utilityModel);
          if (title) {
            await prisma.conversation.update({
              where: { id: conversationId },
              data: { title },
            });
          }
        }

        let memoryAdded = 0;
        try {
          memoryAdded = await extractMemories(userId, content, answer);
        } catch (error) {
          console.error("Extraction de mémoire impossible :", error);
        }

        send({ type: "done", conversationId, title, memoryAdded });
      } catch (error) {
        console.error("Erreur pendant la réponse :", error);
        // Ce qui a déjà été streamé n'est pas perdu : on l'enregistre.
        if (answer.trim()) {
          await prisma.message
            .create({
              data: {
                conversationId,
                role: "ASSISTANT",
                content: answer,
                reasoning: null,
                deepThink,
              },
            })
            .catch(() => {});
        }
        send({
          type: "error",
          message:
            error instanceof Error
              ? error.message
              : "PinAI n'a pas pu répondre.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

/** Titre court dérivé du premier message. */
/** Titre de repli quand le modèle ne rend rien d'exploitable. */
function secours(message: string): string | null {
  const propre = message.trim().replace(/\s+/g, " ");
  if (propre.length < 3) return null;
  if (propre.length <= 48) return propre;
  const coupe = propre.slice(0, 48);
  const espace = coupe.lastIndexOf(" ");
  return (espace > 20 ? coupe.slice(0, espace) : coupe) + "…";
}

async function autoTitle(
  userId: string,
  firstMessage: string,
  utilityModel: string
): Promise<string | null> {
  try {
    const { text: raw, usage } = await complete({
      model: utilityModel,
      temperature: 0.3,
      // Le modèle réfléchit avant de répondre, et sa réflexion se prend sur
      // ce budget : trop serré, il ne reste rien pour le titre lui-même.
      maxTokens: 400,
      messages: [
        { role: "system", content: TITLE_PROMPT },
        { role: "user", content: firstMessage.slice(0, 1000) },
      ],
    });
    await recordUsage(userId, "TITLE", utilityModel, usage);
    const title = raw.trim().replace(/^["'«»\s]+|["'«»\s.]+$/g, "");
    // Un modèle qui ne rend rien laisserait la conversation sur « Nouvelle
    // conversation » pour toujours. Le début du message vaut mieux que ça.
    return title ? title.slice(0, 120) : secours(firstMessage);
  } catch (error) {
    console.error("Titrage impossible :", error);
    return null;
  }
}
