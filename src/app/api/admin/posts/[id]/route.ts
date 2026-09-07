import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { requireAdmin } from "@/lib/admin";
import { postSchema } from "@/app/api/admin/posts/route";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

function kindFor(request: Request) {
  return new URL(request.url).searchParams.get("kind") === "documentation"
    ? "documentation"
    : "blog";
}

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = postSchema
    .partial()
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Article invalide." },
      { status: 400 }
    );
  }

  const { id } = await params;
  if (parsed.data.slug) {
    const clash = await prisma.blogPost.findFirst({
      where: { slug: parsed.data.slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
        { status: 409 }
      );
    }
  }

  const { publishedAt, ...rest } = parsed.data;
  const updated = await prisma.blogPost.updateMany({
    where: { id, kind: kindFor(request) },
    data: {
      ...rest,
      ...(publishedAt === undefined
        ? {}
        : { publishedAt: publishedAt ? new Date(publishedAt) : null }),
    },
  });

  if (updated.count === 0) {
    return Response.json({ error: "Article introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.blog, { expire: 0 });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  const deleted = await prisma.blogPost.deleteMany({
    where: { id, kind: kindFor(request) },
  });
  if (deleted.count === 0) {
    return Response.json({ error: "Article introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.blog, { expire: 0 });
  return Response.json({ ok: true });
}
