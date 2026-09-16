import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { ajusterCredits, soldeDeCredits } from "@/lib/credits";
import { microsDepuisCentimes } from "@/lib/budget-rules";
import { prisma } from "@/lib/prisma";

/**
 * Créditer ou débiter un compte à la main.
 *
 * Le montant se saisit en centimes d'euro : un appel coûte un millième de
 * centime et la base compte en micro-euros, mais personne n'offre
 * « 500 000 » à quelqu'un — on offre cinquante centimes.
 *
 * Rien n'est effacé : un mouvement s'ajoute au journal, éventuellement
 * négatif, et le solde suit. L'historique reste donc entier.
 */

const schema = z.object({
  // Cent euros dans un sens ou dans l'autre : au-delà, c'est une faute de
  // frappe plutôt qu'un geste commercial.
  centimes: z.number().int().min(-10_000).max(10_000).refine((n) => n !== 0, {
    message: "Un ajustement de zéro ne sert à rien.",
  }),
  motif: z.string().trim().max(120).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Ajustement invalide." },
      { status: 400 },
    );
  }

  const { id } = await params;
  const compte = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!compte) return Response.json({ error: "Compte introuvable." }, { status: 404 });

  const applique = await ajusterCredits(
    id,
    microsDepuisCentimes(parsed.data.centimes),
    parsed.data.motif?.trim() || "Correction depuis la console",
  );

  return Response.json({ applique, soldeMicros: await soldeDeCredits(id) });
}
