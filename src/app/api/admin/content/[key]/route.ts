import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { requireAdmin } from "@/lib/admin";
import { docSpec } from "@/lib/cms/documents";
import { estEditable, partieEditable } from "@/lib/cms/edition-rules";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ key: string }> };

/** Enregistre un document éditorial. Le corps est l'objet complet du document. */
export async function PUT(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { key } = await params;
  if (!docSpec(key)) {
    return Response.json({ error: "Document inconnu." }, { status: 404 });
  }
  // Les pages du site se modifient dans le code : la console ne garde que
  // les réglages et les e-mails.
  if (!estEditable(key)) {
    return Response.json(
      { error: "Ce document se modifie dans le code, plus depuis la console." },
      { status: 403 }
    );
  }

  const data = await request.json().catch(() => null);
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return Response.json({ error: "Contenu invalide." }, { status: 400 });
  }

  const editable = partieEditable(key, data as Record<string, unknown>);
  await prisma.siteDocument.upsert({
    where: { key },
    create: { key, data: editable as object },
    update: { data: editable as object },
  });

  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.cms, { expire: 0 });
  return Response.json({ ok: true });
}

/** Revient au contenu livré avec l'application. */
export async function DELETE(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { key } = await params;
  if (!estEditable(key)) {
    return Response.json({ error: "Document verrouillé." }, { status: 403 });
  }
  await prisma.siteDocument.deleteMany({ where: { key } });
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.cms, { expire: 0 });
  return Response.json({ ok: true });
}
