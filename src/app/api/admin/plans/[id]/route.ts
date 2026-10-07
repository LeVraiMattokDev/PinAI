import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { assistantIntrouvable, planInputSchema, requireAdmin } from "@/lib/admin";
import { champsRecus } from "@/lib/champs-recus";
import { appliquerForfaitGratuit } from "@/lib/admin/forfait-gratuit";
import { prisma } from "@/lib/prisma";
import { synchroniserForfait } from "@/lib/stripe-plans";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const brut = await request.json().catch(() => null);
  const parsed = planInputSchema.partial().safeParse(brut);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Forfait invalide." },
      { status: 400 }
    );
  }
  const champs = champsRecus(parsed.data, brut);

  const { id } = await params;
  if (champs.slug) {
    const clash = await prisma.plan.findFirst({
      where: { slug: champs.slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { error: `Le slug « ${champs.slug} » est déjà pris.` },
        { status: 409 }
      );
    }
  }

  if (await assistantIntrouvable(champs.defaultPersonaId)) {
    return Response.json(
      { error: "L'assistant d'accueil choisi n'existe plus." },
      { status: 422 }
    );
  }

  if (champs.organizationId) {
    if (!(await prisma.organization.findUnique({ where: { id: champs.organizationId }, select: { id: true } }))) {
      return Response.json({ error: "L'équipe choisie n'existe plus." }, { status: 422 });
    }
    // Une offre sur mesure ne s'affiche jamais sur la page Tarifs.
    Object.assign(champs, { isPublic: false, isFree: false });
  }

  const updated = await prisma.plan.updateMany({
    where: { id },
    data: champs,
  });
  if (updated.count === 0) {
    return Response.json({ error: "Forfait introuvable." }, { status: 404 });
  }

  // Un prix Stripe est immuable : changer un montant cree un nouveau prix et
  // archive l'ancien, sans toucher aux abonnements en cours.
  if (champs.isFree) await appliquerForfaitGratuit(id);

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

  // Les comptes rattachés, eux, survivent : `User.plan` est en `SetNull`, ils
  // se retrouvent simplement sans forfait. Les sièges d'équipe sont en
  // `Restrict` : sans ce contrôle, la base refuserait la suppression et
  // l'éditeur ne verrait qu'un 500 sans explication.
  const sieges = await prisma.organizationSeat.count({ where: { planId: id } });
  if (sieges > 0) {
    return Response.json(
      {
        error: `Ce forfait est occupé par ${sieges} siège(s) d'équipe. Changez-les de forfait avant de le supprimer.`,
      },
      { status: 409 }
    );
  }

  const deleted = await prisma.plan.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return Response.json({ error: "Forfait introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.plans, { expire: 0 });
  return Response.json({ ok: true });
}
