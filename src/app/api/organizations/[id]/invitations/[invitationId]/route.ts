import { currentUserId } from "@/lib/auth";
import {
  auditOrganization,
  messageErreurOrganisation,
  OrganizationAccessError,
  requireOrganizationRole,
} from "@/lib/organizations";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string; invitationId: string }> };

/**
 * Annule une invitation envoyée par erreur.
 *
 * Sans ce geste, une adresse mal saisie ou un rôle donné à tort restaient
 * valables sept jours, et le siège réservé par l'invitation ne pouvait être
 * ni attribué ni supprimé entre-temps.
 */
export async function DELETE(_: Request, { params }: Context) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id, invitationId } = await params;
  try {
    await requireOrganizationRole(id, userId, "ADMIN");
    // `organizationId` fait partie du filtre : une invitation d'une autre
    // équipe reste introuvable plutôt que révocable.
    const revoquee = await prisma.organizationInvitation.updateMany({
      where: { id: invitationId, organizationId: id, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    if (!revoquee.count) {
      return Response.json(
        { error: "Invitation introuvable ou déjà close." },
        { status: 404 },
      );
    }
    await auditOrganization(id, userId, "invitation.revoked", {
      type: "invitation",
      id: invitationId,
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return Response.json(
      { error: messageErreurOrganisation(error, "Révocation impossible.") },
      { status: error instanceof OrganizationAccessError ? 403 : 400 },
    );
  }
}
