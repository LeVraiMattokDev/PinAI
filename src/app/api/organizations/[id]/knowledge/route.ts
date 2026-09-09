import { currentUserId } from "@/lib/auth";
import { MAX_OCTETS, extraireTexte, genreDuFichier } from "@/lib/documents";
import { auditOrganization, OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { addKnowledgeDocument } from "@/lib/team-knowledge";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const { id } = await params;
  try {
    await requireOrganizationRole(id, userId, "ADMIN");
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    const workspaceId = typeof form?.get("workspaceId") === "string" ? String(form?.get("workspaceId")) : null;
    if (!file || typeof file === "string") return Response.json({ error: "Aucun fichier reçu." }, { status: 400 });
    if (file.size > MAX_OCTETS) return Response.json({ error: `« ${file.name} » dépasse 15 Mo.` }, { status: 413 });
    if (!genreDuFichier(file.name, file.type)) return Response.json({ error: "Format non pris en charge. PDF, Word, texte ou Markdown uniquement." }, { status: 415 });
    if (workspaceId && !(await prisma.organizationWorkspace.findFirst({ where: { id: workspaceId, organizationId: id }, select: { id: true } }))) {
      return Response.json({ error: "Espace de connaissances introuvable." }, { status: 404 });
    }
    const extracted = await extraireTexte(file.name, file.type, await file.arrayBuffer());
    if (!extracted.texte.trim()) return Response.json({ error: "Ce fichier ne contient aucun texte exploitable." }, { status: 422 });
    const document = await addKnowledgeDocument({ organizationId: id, workspaceId, name: file.name.slice(0, 240), mimeType: file.type || "application/octet-stream", content: extracted.texte, createdById: userId });
    await auditOrganization(id, userId, "knowledge.uploaded", { type: "knowledge_document", id: document.id, metadata: { name: document.name } });
    return Response.json({ document }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Import impossible." }, { status: error instanceof OrganizationAccessError ? 403 : 422 });
  }
}
