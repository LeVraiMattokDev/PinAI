import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 40;

/**
 * Liste administrative des conversations.
 *
 * Elle ne partage aucun des champs d'authentification ou de facturation des
 * comptes : l'administration a besoin de contextualiser un échange, pas de
 * recevoir une copie des données sensibles du compte.
 */
export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const rawPage = Number(url.searchParams.get("page") ?? 1);
  const page = Number.isSafeInteger(rawPage)
    ? Math.max(1, Math.min(10_000, rawPage))
    : 1;
  const where = q
    ? {
        OR: [
          { title: { contains: q, mode: "insensitive" as const } },
          { user: { email: { contains: q, mode: "insensitive" as const } } },
          { user: { name: { contains: q, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.conversation.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        updatedAt: true,
        user: { select: { name: true, email: true } },
        persona: { select: { name: true } },
        _count: { select: { messages: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { content: true },
        },
      },
    }),
    prisma.conversation.count({ where }),
  ]);

  return Response.json({
    page,
    pageSize: PAGE_SIZE,
    total,
    conversations: rows.map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updatedAt.toISOString(),
      user: row.user,
      assistant: row.persona?.name ?? null,
      messageCount: row._count.messages,
      preview: row.messages[0]?.content.slice(0, 180) ?? "",
    })),
  });
}
