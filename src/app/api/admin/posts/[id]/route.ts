import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { requireAdmin } from "@/lib/admin";
import { champsRecus } from "@/lib/champs-recus";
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

  const brut = await request.json().catch(() => null);
  const parsed = postSchema.partial().safeParse(brut);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Article invalide." },
      { status: 400 }
    );
  }

  const champs = champsRecus(parsed.data, brut);

  const { id } = await params;
  if (champs.slug) {
    const clash = await prisma.blogPost.findFirst({
      where: { slug: champs.slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) {
      return Response.json(
        { error: `Le slug « ${champs.slug} » est déjà pris.` },
        { status: 409 }
      );
    }
  }

  const { publishedAt, ...rest } = champs;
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
