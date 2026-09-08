import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { sendOrganizationInvitation } from "@/lib/mail";
import { auditOrganization, hashSecret, invitationToken, normalizeTeamEmail, OrganizationAccessError, requireOrganizationRole } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ email: z.string().email(), role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"), seatId: z.string().min(1).nullable().optional() });

export async function POST(request: Request, { params }: Context) {
  const actorId = await currentUserId();
  if (!actorId) return Response.json({ error: "Non connecté." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invitation invalide." }, { status: 400 });
  const { id } = await params;
  try {
    await requireOrganizationRole(id, actorId, "ADMIN");
    const email = normalizeTeamEmail(parsed.data.email);
    const organization = await prisma.organization.findUnique({ where: { id }, select: { name: true } });
    if (!organization) return Response.json({ error: "Équipe introuvable." }, { status: 404 });
    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser && await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId: id, userId: existingUser.id } } })) {
      return Response.json({ error: "Cette personne est déjà membre." }, { status: 409 });
    }
    if (parsed.data.seatId) {
      const seat = await prisma.organizationSeat.findFirst({
        where: {
          id: parsed.data.seatId,
          organizationId: id,
          userId: null,
          plannedInvitations: {
            none: {
              status: "PENDING",
              expiresAt: { gt: new Date() },
              email: { not: email },
            },
          },
        },
        select: { id: true },
      });
      if (!seat) return Response.json({ error: "Le siège choisi n'est pas disponible." }, { status: 409 });
    }
    await prisma.organizationInvitation.updateMany({ where: { organizationId: id, email, status: "PENDING" }, data: { status: "REVOKED" } });
    const token = invitationToken();
    const invitation = await prisma.organizationInvitation.create({
      data: { organizationId: id, email, role: parsed.data.role, plannedSeatId: parsed.data.seatId ?? null, tokenHash: hashSecret(token), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
      select: { id: true, expiresAt: true },
    });
    await auditOrganization(id, actorId, "member.invited", { type: "invitation", id: invitation.id, metadata: { email, role: parsed.data.role } });
    await sendOrganizationInvitation(email, { organizationName: organization.name, acceptUrl: `${appUrl()}/teams/invitation?token=${encodeURIComponent(token)}` });
    return Response.json({ invitation: { id: invitation.id, email, expiresAt: invitation.expiresAt } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invitation impossible." }, { status: error instanceof OrganizationAccessError ? 403 : 400 });
  }
}
