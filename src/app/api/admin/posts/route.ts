import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { postSchema } from "@/lib/admin/post-schema";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

function kindFor(request: Request) {
  return new URL(request.url).searchParams.get("kind") === "documentation"
    ? "documentation"
    : "blog";
}

export async function GET(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const posts = await prisma.blogPost.findMany({
    where: { kind: kindFor(request) },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });
  return Response.json({ posts });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Article invalide." },
      { status: 400 }
    );
  }

  const clash = await prisma.blogPost.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (clash) {
    return Response.json(
      { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
      { status: 409 }
    );
  }

  const { publishedAt, ...rest } = parsed.data;
  const post = await prisma.blogPost.create({
    data: {
      ...rest,
      kind: kindFor(request),
      publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
    },
  });

  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.blog, { expire: 0 });
  return Response.json({ post }, { status: 201 });
}
