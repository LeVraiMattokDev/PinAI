import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Suppression définitive du compte.
 *
 * Les conversations, messages, notes de mémoire, sessions et comptes liés
 * partent avec, via les cascades déclarées dans le schéma. Le client doit
 * confirmer explicitement en renvoyant l'adresse e-mail du compte.
 */
export async function DELETE(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as {
    confirmEmail?: string;
  } | null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!user) return Response.json({ error: "Compte introuvable." }, { status: 404 });

  if (body?.confirmEmail?.trim().toLowerCase() !== user.email.toLowerCase()) {
    return Response.json(
      { error: "L'adresse saisie ne correspond pas au compte." },
      { status: 400 }
    );
  }

  await prisma.userSettings.deleteMany({ where: { userId } });
  await prisma.user.delete({ where: { id: userId } });

  return Response.json({ ok: true });
}
