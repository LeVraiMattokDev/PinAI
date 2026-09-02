import { z } from "zod";
import { isLastAdmin, requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).nullable().optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  planId: z.string().min(1).nullable().optional(),
  blocked: z.boolean().optional(),
  /// Rouvre l'import de mémoire, épuisé après un premier usage.
  reouvrirImport: z.literal(true).optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  const { id } = await params;

  // Garde-fous : ne pas se verrouiller dehors soi-même, ni vider la liste des
  // administrateurs.
  if (id === guard.adminId && parsed.data.role === "USER") {
    return Response.json(
      { error: "Vous ne pouvez pas retirer votre propre rôle d'administrateur." },
      { status: 400 }
    );
  }
  if (id === guard.adminId && parsed.data.blocked === true) {
    return Response.json(
      { error: "Vous ne pouvez pas suspendre votre propre compte." },
      { status: 400 }
    );
  }
  if (parsed.data.role === "USER" && (await isLastAdmin(id))) {
    return Response.json(
      { error: "C'est le dernier administrateur : promouvez quelqu'un d'abord." },
      { status: 400 }
    );
  }

  if (parsed.data.planId) {
    const plan = await prisma.plan.findUnique({
      where: { id: parsed.data.planId },
      select: { id: true },
    });
    if (!plan) {
      return Response.json({ error: "Forfait introuvable." }, { status: 400 });
    }
  }

  // L'import de mémoire vit dans les réglages, pas sur le compte : il se
  // traite à part, et la mise à jour du compte n'en veut pas dans ses données.
  const { reouvrirImport, ...champsDuCompte } = parsed.data;

  if (reouvrirImport) {
    await prisma.userSettings.upsert({
      where: { userId: id },
      create: { userId: id },
      update: { memoryImportedAt: null },
    });
  }

  const updated = await prisma.user.updateMany({
    where: { id },
    data: champsDuCompte,
  });
  if (updated.count === 0) {
    return Response.json({ error: "Compte introuvable." }, { status: 404 });
  }

  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  if (id === guard.adminId) {
    return Response.json(
      {
        error:
          "Supprimez votre propre compte depuis vos paramètres, pas depuis la console.",
      },
      { status: 400 }
    );
  }
  if (await isLastAdmin(id)) {
    return Response.json(
      { error: "C'est le dernier administrateur : promouvez quelqu'un d'abord." },
      { status: 400 }
    );
  }

  await prisma.userSettings.deleteMany({ where: { userId: id } });
  const deleted = await prisma.user.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return Response.json({ error: "Compte introuvable." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
