import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { addMemory, clearMemories, listMemories } from "@/lib/memory";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_API_CHAT } from "@/lib/textes/api-chat";

/** Ce que PinAI retient de l'utilisateur, plus l'état de l'interrupteur. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });

  const [memories, settings] = await Promise.all([
    listMemories(userId),
    prisma.userSettings.findUnique({ where: { userId } }),
  ]);

  return Response.json({
    memories,
    memoryEnabled: settings?.memoryEnabled ?? true,
  });
}

const addSchema = z.object({
  content: z.string().trim().min(3).max(240),
  key: z.string().trim().max(40).optional(),
});

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: (await textesServeur(T_API_CHAT)).noteInvalide }, { status: 400 });
  }

  const memory = await addMemory(userId, parsed.data.content, {
    key: parsed.data.key,
    source: "USER",
  });
  return Response.json({ memory }, { status: 201 });
}

/** Efface toute la mémoire de l'utilisateur. */
export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });

  const deleted = await clearMemories(userId);
  return Response.json({ ok: true, deleted });
}
