import { currentUserId } from "@/lib/auth";
import { estLangue } from "@/lib/langue-rules";
import { prisma } from "@/lib/prisma";

/**
 * Garde la langue choisie sur le compte. Le cookie suffit au site ; les
 * e-mails, eux, partent sans visite et n'ont que ce champ pour savoir.
 * Un visiteur sans compte reçoit un 204 : il n'y a rien à garder.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { langue?: unknown } | null;
  if (!estLangue(body?.langue)) return Response.json({ error: "Langue inconnue." }, { status: 400 });
  const userId = await currentUserId();
  if (userId) await prisma.user.update({ where: { id: userId }, data: { langue: body.langue } });
  return new Response(null, { status: 204 });
}
