import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export const postSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Le slug n'accepte que minuscules, chiffres et tirets."),
  tag: z.string().trim().min(1).max(40),
  title: z.string().trim().min(3).max(200),
  excerpt: z.string().trim().max(600),
  author: z.string().trim().max(80).default("PinAI"),
  // Le chapô ouvre l'article : une limite de 600 caractères le forçait à
  // devenir un résumé artificiellement court. La colonne Postgres est TEXT.
  lead: z.string().trim().nullable().optional(),
  coverImage: z.string().trim().max(512).nullable().optional(),
  coverSize: z.enum(["compact", "normal", "wide"]).nullable().optional(),
  body: z
    .array(
      z.object({
        kind: z.enum(["h", "p", "quote"]),
        text: z.string().trim().min(1).max(4000),
      })
    )
    .max(200)
    .default([]),
  toc: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  readingTime: z.string().trim().max(40).nullable().optional(),
  featured: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  /** Date ISO, ou null pour un brouillon non daté. */
  publishedAt: z.string().datetime().nullable().optional(),
});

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
