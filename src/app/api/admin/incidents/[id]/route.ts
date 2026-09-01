import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const schema = z
  .object({
    title: z.string().trim().min(3).max(160),
    severity: z.enum(["DEGRADED", "OUTAGE", "MAINTENANCE"]),
    status: z.enum(["INVESTIGATING", "IDENTIFIED", "MONITORING", "RESOLVED"]),
    isPublic: z.boolean(),
  })
  .partial();

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Incident invalide." },
      { status: 400 }
    );
  }

  const { id } = await params;
  const updated = await prisma.incident.updateMany({
    where: { id },
    data: {
      ...parsed.data,
      // Passer en « résolu » horodate la clôture ; en sortir la rouvre.
      ...(parsed.data.status === undefined
        ? {}
        : parsed.data.status === "RESOLVED"
          ? { resolvedAt: new Date() }
          : { resolvedAt: null }),
    },
  });

  if (updated.count === 0) {
    return Response.json({ error: "Incident introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  const deleted = await prisma.incident.deleteMany({ where: { id } });
  if (deleted.count === 0) {
    return Response.json({ error: "Incident introuvable." }, { status: 404 });
  }
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ ok: true });
}

/** Ajoute une communication horodatée à l'incident. */
export async function POST(request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const parsed = z
    .object({ body: z.string().trim().min(3).max(2000) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Message invalide." }, { status: 400 });
  }

  const { id } = await params;
  const incident = await prisma.incident.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!incident) {
    return Response.json({ error: "Incident introuvable." }, { status: 404 });
  }

  const update = await prisma.incidentUpdate.create({
    data: { incidentId: id, body: parsed.data.body },
  });
  // L\'éditeur doit voir sa modification tout de suite : pas de contenu
  // périmé servi en attendant.
  revalidateTag(TAGS.status, { expire: 0 });
  return Response.json({ update }, { status: 201 });
}
