import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 50;

/** Liste des comptes, filtrable par recherche libre et par forfait. */
export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const planId = url.searchParams.get("plan")?.trim() ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));

  const where = {
    ...(q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" as const } },
            { name: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(planId ? (planId === "none" ? { planId: null } : { planId }) : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        blocked: true,
        createdAt: true,
        passwordHash: true,
        plan: { select: { id: true, name: true } },
        _count: { select: { conversations: true, memories: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return Response.json({
    total,
    page,
    pageSize: PAGE_SIZE,
    users: users.map(({ passwordHash, _count, ...u }) => ({
      ...u,
      // On expose l'existence d'un mot de passe, jamais son empreinte.
      hasPassword: passwordHash !== null,
      conversationCount: _count.conversations,
      memoryCount: _count.memories,
    })),
  });
}
