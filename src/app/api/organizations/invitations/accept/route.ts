import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { auditOrganization, hashSecret, messageErreurOrganisation } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

const schema = z.object({ token: z.string().min(20) });

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Connectez-vous ou créez votre compte avant d'accepter l'invitation." }, { status: 401 });
  // Le jeton est comparé par empreinte : sans borne, la route répond « expirée
  // ou déjà utilisée » assez vite pour servir d'oracle. Le cas symétrique de
  // la réinitialisation de mot de passe est borné de la même façon.
  const parCompte = rateLimit(`invitation-accept:${userId}`, 20, 60 * 60 * 1000);
  if (!parCompte.ok) return tooManyRequests(parCompte, "Trop de tentatives. Réessayez plus tard.");
  const parIp = rateLimit(`invitation-accept-ip:${clientIp(request)}`, 20, 60 * 60 * 1000);
  if (!parIp.ok) return tooManyRequests(parIp, "Trop de tentatives depuis cette connexion.");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invitation invalide." }, { status: 400 });
  const invitation = await prisma.organizationInvitation.findUnique({
    where: { tokenHash: hashSecret(parsed.data.token) },
    select: { id: true, organizationId: true, email: true, role: true, plannedSeatId: true, status: true, expiresAt: true },
  });
  if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) {
    if (invitation?.status === "PENDING") await prisma.organizationInvitation.update({ where: { id: invitation.id }, data: { status: "EXPIRED" } });
    return Response.json({ error: "Cette invitation est expirée ou a déjà été utilisée." }, { status: 410 });
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user || user.email.toLowerCase() !== invitation.email) return Response.json({ error: "Cette invitation a été envoyée à une autre adresse e-mail." }, { status: 403 });
  try {
    await prisma.$transaction(async (tx) => {
      // L'invitation est réclamée d'abord, et sous condition : le statut lu
      // plus haut l'a été hors transaction, et deux envois simultanés du même
      // jeton passaient tous les deux la porte.
      const reclamee = await tx.organizationInvitation.updateMany({
        where: { id: invitation.id, status: "PENDING", expiresAt: { gt: new Date() } },
        data: { status: "ACCEPTED", acceptedAt: new Date(), acceptedById: userId },
      });
      if (!reclamee.count) throw new Error("Cette invitation est expirée ou a déjà été utilisée.");
      // Le rôle d'un membre déjà présent n'est jamais rétrogradé par une
      // invitation : un propriétaire doit le rester.
      await tx.organizationMember.upsert({
        where: { organizationId_userId: { organizationId: invitation.organizationId, userId } },
        create: { organizationId: invitation.organizationId, userId, role: invitation.role },
        update: {},
      });
      if (invitation.plannedSeatId) {
        const existingSeat = await tx.organizationSeat.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (existingSeat && existingSeat.id !== invitation.plannedSeatId) {
          throw new Error("Votre compte possède déjà un siège dans une autre équipe.");
        }
        const occupied = await tx.organizationSeat.findUnique({ where: { id: invitation.plannedSeatId }, select: { organizationId: true, userId: true } });
        if (!occupied || occupied.organizationId !== invitation.organizationId || (occupied.userId && occupied.userId !== userId)) throw new Error("Le siège prévu n'est plus disponible.");
        if (!occupied.userId) {
          await tx.organizationSeat.update({ where: { id: invitation.plannedSeatId }, data: { userId } });
        }
      }
    });
    await auditOrganization(invitation.organizationId, userId, "invitation.accepted", { type: "invitation", id: invitation.id });
    return Response.json({ organizationId: invitation.organizationId });
  } catch (error) { return Response.json({ error: messageErreurOrganisation(error, "Invitation impossible.") }, { status: 409 }); }
}
