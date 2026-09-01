import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Le slug n'accepte que minuscules, chiffres et tirets."),
  name: z.string().trim().min(1).max(80),
  state: z
    .enum(["OPERATIONAL", "DEGRADED", "OUTAGE", "MAINTENANCE"])
    .default("OPERATIONAL"),
  uptime: z.string().trim().max(20).nullable().optional(),
  position: z.number().int().min(0).max(999).default(0),
});

export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const services = await prisma.service.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  return Response.json({ services });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Service invalide." },
      { status: 400 }
    );
  }

  const clash = await prisma.service.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (clash) {
    return Response.json(
      { error: `Le slug « ${parsed.data.slug} » est déjà pris.` },
      { status: 409 }
    );
  }

  const service = await prisma.service.create({ data: parsed.data });
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ service }, { status: 201 });
}
