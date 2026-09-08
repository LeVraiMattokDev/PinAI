import { currentUserId } from "@/lib/auth";
import { OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { createOrganizationCheckoutSession } from "@/lib/stripe";

type Context = { params: Promise<{ id: string }> };

/** Permet au propriétaire de reprendre un Checkout annulé ou interrompu. */
export async function POST(_: Request, { params }: Context) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;

  try {
    await requireOrganizationRole(id, userId, "OWNER");
    const checkout = await createOrganizationCheckoutSession(id, userId);
    return Response.json(checkout);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Paiement impossible." },
      { status: error instanceof OrganizationAccessError ? 403 : 400 },
    );
  }
}
