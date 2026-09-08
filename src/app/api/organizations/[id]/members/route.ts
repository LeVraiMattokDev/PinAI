import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { auditOrganization, OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("role"), userId: z.string().min(1), role: z.enum(["ADMIN", "MEMBER"]) }),
  z.object({ action: z.literal("remove"), userId: z.string().min(1) }),
]);

export async function POST(request: Request, { params }: Context) {
  const actorId = await currentUserId();
  if (!actorId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Action de membre invalide." }, { status: 400 });
  const { id } = await params;
  try {
    await requireOrganizationRole(id, actorId, "ADMIN");
    const target = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } }, select: { role: true } });
    if (!target) return Response.json({ error: "Membre introuvable." }, { status: 404 });
    if (target.role === "OWNER") return Response.json({ error: "Le propriétaire ne peut pas être modifié ici." }, { status: 409 });
    if (parsed.data.action === "role") {
      await prisma.organizationMember.update({ where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } }, data: { role: parsed.data.role } });
      await auditOrganization(id, actorId, "role.changed", { type: "member", id: parsed.data.userId, metadata: { role: parsed.data.role } });
    } else {
      await prisma.$transaction([
        prisma.organizationSeat.updateMany({ where: { organizationId: id, userId: parsed.data.userId }, data: { userId: null } }),
        prisma.organizationMember.delete({ where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } } }),
      ]);
      await auditOrganization(id, actorId, "member.removed", { type: "member", id: parsed.data.userId });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Action impossible." }, { status: error instanceof OrganizationAccessError ? 403 : 400 });
  }
}
