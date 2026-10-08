import { currentUserId } from "@/lib/auth";
import { auditOrganization, messageErreurOrganisation, OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

/**
 * Quitter une équipe de son propre chef.
 *
 * Jusqu'ici, un membre ne pouvait sortir que si un administrateur le
 * retirait : rejoindre une équipe était réversible d'un seul côté. C'est la
 * même opération que `members` → `remove`, mais l'acteur est la cible, et
 * c'est la seule raison pour laquelle elle ne demande pas le rôle ADMIN.
 *
 * Le propriétaire fait exception. Une équipe sans propriétaire n'a plus
 * personne pour gérer la facturation ni les sièges : il doit d'abord passer
 * la main, ou supprimer l'équipe.
 */

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const actorId = await currentUserId();
  if (!actorId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  const { id } = await params;
  try {
    const membership = await requireOrganizationRole(id, actorId, "MEMBER");
    if (membership.role === "OWNER") {
      return Response.json({ error: t.equipes.transmettre }, { status: 409 });
    }
    // Le siège est libéré et non supprimé : l'équipe l'a payé, elle le garde
    // pour la personne suivante.
    await prisma.$transaction([
      prisma.organizationSeat.updateMany({ where: { organizationId: id, userId: actorId }, data: { userId: null } }),
      prisma.organizationMember.delete({ where: { organizationId_userId: { organizationId: id, userId: actorId } } }),
    ]);
    await auditOrganization(id, actorId, "member.left", { type: "member", id: actorId });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: messageErreurOrganisation(error, t.equipes.actionImpossible) }, { status: error instanceof OrganizationAccessError ? 403 : 400 });
  }
}
