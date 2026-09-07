import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

/** Contenu complet d'un fil, demandé seulement après sélection explicite. */
export async function GET(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  const conversation = await prisma.conversation.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
      user: { select: { name: true, email: true } },
      persona: { select: { name: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          content: true,
          createdAt: true,
          images: true,
          documents: true,
          persona: { select: { name: true } },
        },
      },
    },
  });
  if (!conversation) {
    return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  }

  return Response.json({
    ...conversation,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
    assistant: conversation.persona?.name ?? null,
    messages: conversation.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
      assistant: message.persona?.name ?? null,
      imageCount: message.images.length,
      documents: Array.isArray(message.documents)
        ? message.documents
            .map((document) => {
              if (typeof document !== "object" || document === null || Array.isArray(document)) {
                return "Document";
              }
              const name = (document as Record<string, unknown>).nom;
              return typeof name === "string" ? name : "Document";
            })
        : [],
    })),
  });
}
