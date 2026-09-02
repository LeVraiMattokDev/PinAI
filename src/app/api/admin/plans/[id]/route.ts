import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { planInputSchema, requireAdmin } from "@/lib/admin";
import { appliquerForfaitGratuit } from "@/lib/admin/forfait-gratuit";
import { prisma } from "@/lib/prisma";
import { synchroniserForfait } from "@/lib/stripe-plans";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = planInputSchema
    .partial()
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Forfait invalide." },
      { status: 400 }
    );
  }

  const { id } = await params;
  if (parsed.data.slug) {
    const clash = await prisma.plan.findFirst({
      where: { slug: parsed.data.slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.plan.updateMany({
    where: { id },
    data: parsed.data,
  });
  if (updated.count === 0) {
    return Response.json({ error: "Forfait introuvable." }, { status: 404 });
  }

  // Un prix Stripe est immuable : changer un montant cree un nouveau prix et
  // archive l'ancien, sans toucher aux abonnements en cours.
  if (parsed.data.isFree) await appliquerForfaitGratuit(id);

  const stripe = await synchroniserForfait(id);
  const plan = await prisma.plan.findUnique({ where: { id } });
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.plans, { expire: 0 });
  return Response.json({ plan, stripe });
}

export async function DELETE(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  // Les comptes rattachés ne sont pas supprimés : la relation passe à null
  // (onDelete: SetNull), ils se retrouvent simplement sans forfait.
  const deleted = await prisma.plan.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return Response.json({ error: "Forfait introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.plans, { expire: 0 });
  return Response.json({ ok: true });
}
