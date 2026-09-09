import { requireAdmin } from "@/lib/admin";
import { MAX_OCTETS, extraireTexte, genreDuFichier } from "@/lib/documents";
import { auditOrganization } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { addKnowledgeDocument } from "@/lib/team-knowledge";

type Context = { params: Promise<{ id: string }> };

/** Import de connaissance depuis la console, sans usurper le compte d'un membre. */
export async function POST(request: Request, { params }: Context) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;
  const organization = await prisma.organization.findUnique({ where: { id }, select: { id: true } });
  if (!organization) return Response.json({ error: "Équipe introuvable." }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return Response.json({ error: "Choisissez un document." }, { status: 400 });
  if (file.size > MAX_OCTETS) return Response.json({ error: `« ${file.name} » dépasse 15 Mo.` }, { status: 413 });
  if (!genreDuFichier(file.name, file.type)) {
    return Response.json({ error: "Format non pris en charge. PDF, Word, texte ou Markdown uniquement." }, { status: 415 });
  }

  try {
    const extracted = await extraireTexte(file.name, file.type, await file.arrayBuffer());
    if (!extracted.texte.trim()) return Response.json({ error: "Ce fichier ne contient aucun texte exploitable." }, { status: 422 });
    const document = await addKnowledgeDocument({
      organizationId: id,
      workspaceId: null,
      name: file.name.slice(0, 240),
      mimeType: file.type || "application/octet-stream",
      content: extracted.texte,
      createdById: guard.adminId,
    });
    await auditOrganization(id, guard.adminId, "knowledge.uploaded_by_admin", {
      type: "knowledge_document",
      id: document.id,
      metadata: { name: document.name },
    });
    return Response.json({ document }, { status: 201 });
  } catch {
    return Response.json({ error: "Le document n'a pas pu être préparé." }, { status: 422 });
  }
}
