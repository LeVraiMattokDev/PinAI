import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  password: z
    .string()
    .min(8, "Le mot de passe doit faire au moins 8 caractères.")
    .max(200),
});

/**
 * Définit un nouveau mot de passe pour un compte.
 *
 * Il n'y a pas d'envoi d'e-mail dans ce projet : l'administrateur choisit le
 * mot de passe et le transmet lui-même. Les sessions ouvertes du compte
 * restent valides — elles sont en JWT et expirent d'elles-mêmes ; suspendez
 * le compte si vous voulez le déconnecter immédiatement.
 */
export async function POST(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Mot de passe invalide." },
      { status: 400 }
    );
  }

  const { id } = await params;
  const updated = await prisma.user.updateMany({
    where: { id },
    data: { passwordHash: await bcrypt.hash(parsed.data.password, 12) },
  });
  if (updated.count === 0) {
    return Response.json({ error: "Compte introuvable." }, { status: 404 });
  }

  return Response.json({ ok: true });
}
