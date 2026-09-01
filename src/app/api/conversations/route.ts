import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Liste les conversations de l'utilisateur, la plus récente d'abord. */
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const conversations = await prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });

  return Response.json({
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updatedAt,
      messageCount: c._count.messages,
    })),
  });
}

const createSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  const conversation = await prisma.conversation.create({
    data: {
      userId,
      ...(parsed.success && parsed.data.title
        ? { title: parsed.data.title }
        : {}),
    },
    select: { id: true, title: true, updatedAt: true },
  });

  return Response.json({ conversation }, { status: 201 });
}
