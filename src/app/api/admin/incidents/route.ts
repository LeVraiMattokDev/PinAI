import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  title: z.string().trim().min(3).max(160),
  severity: z.enum(["DEGRADED", "OUTAGE", "MAINTENANCE"]).default("DEGRADED"),
  status: z
    .enum(["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"])
    .default("INVESTIGATING"),
  isPublic: z.boolean().default(true),
  /** Première communication, facultative mais recommandée. */
  body: z.string().trim().max(2000).optional(),
});

export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const incidents = await prisma.incident.findMany({
    orderBy: { startedAt: "desc" },
    include: { updates: { orderBy: { postedAt: "desc" } } },
  });
  return Response.json({ incidents });
}

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Incident invalide." },
      { status: 400 }
    );
  }
  const { body, ...rest } = parsed.data;

  const incident = await prisma.incident.create({
    data: {
      ...rest,
      resolvedAt: rest.status === "RESOLVED" ? new Date() : null,
      ...(body ? { updates: { create: { body } } } : {}),
    },
    include: { updates: true },
  });

  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ incident }, { status: 201 });
}
