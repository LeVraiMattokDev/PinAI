import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { auditOrganization, messageErreurOrganisation, OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Context = { params: Promise<{ id: string }> };
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("role"), userId: z.string().min(1), role: z.enum(["ADMIN", "MEMBER"]) }),
  z.object({ action: z.literal("remove"), userId: z.string().min(1) }),
]);

export async function POST(request: Request, { params }: Context) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const actorId = await currentUserId();
  if (!actorId) return Response.json({ error: t.nonConnecte }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: t.equipes.actionMembre }, { status: 400 });
  const { id } = await params;
  try {
    await requireOrganizationRole(id, actorId, "ADMIN");
    const target = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: id, userId: parsed.data.userId } }, select: { role: true } });
    if (!target) return Response.json({ error: t.equipes.membreIntrouvable }, { status: 404 });
    if (target.role === "OWNER") return Response.json({ error: t.equipes.proprietaire }, { status: 409 });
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
    return Response.json({ error: messageErreurOrganisation(error, t.equipes.actionImpossible) }, { status: error instanceof OrganizationAccessError ? 403 : 400 });
  }
}
