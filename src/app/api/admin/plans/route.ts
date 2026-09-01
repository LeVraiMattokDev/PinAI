import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { planInputSchema, requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const plans = await prisma.plan.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { users: true } } },
  });

  return Response.json({
    plans: plans.map((p) => ({ ...p, userCount: p._count.users })),
  });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = planInputSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Forfait invalide." },
      { status: 400 }
    );
  }

  const existing = await prisma.plan.findUnique({
    where: { slug: parsed.data.slug },
  });
  if (existing) {
    return Response.json(
      { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
      { status: 409 }
    );
  }

  const plan = await prisma.plan.create({ data: parsed.data });
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.plans, { expire: 0 });
  return Response.json({ plan }, { status: 201 });
}
