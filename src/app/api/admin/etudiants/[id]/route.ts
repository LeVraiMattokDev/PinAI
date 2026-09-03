import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { deciderDemande } from "@/lib/etudiant-demande";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  accepte: z.boolean(),
  /// Montré au demandeur quand la réponse est non.
  motif: z.string().trim().max(600).optional(),
});

/** Accepte ou refuse une demande de tarif étudiant. */
export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  const { id } = await params;
  const fait = await deciderDemande(
    guard.adminId,
    id,
    parsed.data.accepte,
    parsed.data.motif,
  );
  if (!fait) {
    return Response.json({ error: "Demande introuvable." }, { status: 404 });
  }

  return Response.json({ ok: true });
}
