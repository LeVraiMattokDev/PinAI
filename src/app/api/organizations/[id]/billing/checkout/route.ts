import { currentUserId } from "@/lib/auth";
import { OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { createOrganizationCheckoutSession } from "@/lib/stripe";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Context = { params: Promise<{ id: string }> };

/** Permet au propriétaire de reprendre un Checkout annulé ou interrompu. */
export async function POST(_: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  const { id } = await params;

  try {
    await requireOrganizationRole(id, userId, "OWNER");
    const checkout = await createOrganizationCheckoutSession(id, userId);
    return Response.json(checkout);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : t.equipes.paiementImpossible },
      { status: error instanceof OrganizationAccessError ? 403 : 400 },
    );
  }
}
