import { currentUserId } from "@/lib/auth";
import {
  auditOrganization,
  messageErreurOrganisation,
  OrganizationAccessError,
  requireOrganizationRole,
} from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Context = { params: Promise<{ id: string; invitationId: string }> };

/**
 * Annule une invitation envoyée par erreur.
 *
 * Sans ce geste, une adresse mal saisie ou un rôle donné à tort restaient
 * valables sept jours, et le siège réservé par l'invitation ne pouvait être
 * ni attribué ni supprimé entre-temps.
 */
export async function DELETE(_: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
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
        { error: t.equipes.invitationIntrouvable },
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
      { error: messageErreurOrganisation(error, t.equipes.revocationImpossible) },
      { status: error instanceof OrganizationAccessError ? 403 : 400 },
    );
  }
}
