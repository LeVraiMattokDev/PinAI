import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

/** Une conversation et l'intégralité de ses messages. */
export async function GET(_request: Request, { params }: Params) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const { id } = await params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (!conversation) {
    return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  }
  return Response.json({ conversation });
}

const renameSchema = z.object({ title: z.string().trim().min(1).max(120) });

export async function PATCH(request: Request, { params }: Params) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const parsed = renameSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Titre invalide." }, { status: 400 });
  }

  const { id } = await params;
  const res = await prisma.conversation.updateMany({
    where: { id, userId },
    data: { title: parsed.data.title },
  });

  if (res.count === 0) {
    return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  }
  return Response.json({ ok: true, title: parsed.data.title });
}

export async function DELETE(_request: Request, { params }: Params) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const { id } = await params;
  const res = await prisma.conversation.deleteMany({ where: { id, userId } });

  if (res.count === 0) {
    return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
