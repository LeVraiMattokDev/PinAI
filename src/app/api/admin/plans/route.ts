import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { assistantIntrouvable, planInputSchema, requireAdmin } from "@/lib/admin";
import { appliquerForfaitGratuit } from "@/lib/admin/forfait-gratuit";
import { prisma } from "@/lib/prisma";
import { synchroniserForfait } from "@/lib/stripe-plans";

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

  if (await assistantIntrouvable(parsed.data.defaultPersonaId)) {
    return Response.json(
      { error: "L'assistant d'accueil choisi n'existe plus." },
      { status: 422 }
    );
  }

  if (parsed.data.organizationId && !(await prisma.organization.findUnique({ where: { id: parsed.data.organizationId }, select: { id: true } }))) {
    return Response.json({ error: "L'équipe choisie n'existe plus." }, { status: 422 });
  }
  // Une offre sur mesure ne s'affiche jamais sur la page Tarifs.
  const plan = await prisma.plan.create({
    data: parsed.data.organizationId ? { ...parsed.data, isPublic: false, isFree: false } : parsed.data,
  });

  // Le produit et les prix Stripe suivent tout seuls. Un echec ici ne perd pas
  // le forfait : il est deja enregistre, et la console dit ce qui a manque.
  if (parsed.data.isFree) await appliquerForfaitGratuit(plan.id);

  const stripe = await synchroniserForfait(plan.id);
  const enregistre = await prisma.plan.findUnique({ where: { id: plan.id } });
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.plans, { expire: 0 });
  return Response.json({ plan: enregistre, stripe }, { status: 201 });
}
