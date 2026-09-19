import { z } from "zod";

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
