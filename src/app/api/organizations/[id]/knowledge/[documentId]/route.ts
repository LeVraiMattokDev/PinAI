import { currentUserId } from "@/lib/auth";
import { auditOrganization, messageErreurOrganisation, OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Context = { params: Promise<{ id: string; documentId: string }> };

export async function DELETE(_: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  const { id, documentId } = await params;
  try {
    await requireOrganizationRole(id, userId, "ADMIN");
    const document = await prisma.organizationKnowledgeDocument.findFirst({ where: { id: documentId, organizationId: id }, select: { id: true } });
    if (!document) return Response.json({ error: t.equipes.documentIntrouvable }, { status: 404 });
    await prisma.organizationKnowledgeDocument.delete({ where: { id: document.id } });
    await auditOrganization(id, userId, "knowledge.deleted", { type: "knowledge_document", id: document.id });
    return Response.json({ ok: true });
  } catch (error) { return Response.json({ error: messageErreurOrganisation(error, t.equipes.suppressionImpossible) }, { status: error instanceof OrganizationAccessError ? 403 : 400 }); }
}
