import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gardePinBot } from "@/lib/pinbot/garde";

type Params = { params: Promise<{ id: string }> };

const corps = z.object({ contenu: z.string().trim().min(2).max(500) });

export async function PATCH(request: Request, { params }: Params) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Note invalide." }, { status: 400 });
  const { id } = await params;
  const r = await prisma.pinBotNote.updateMany({ where: { id, pinbotId: g.pinbot.id }, data: { contenu: parsed.data.contenu } });
  return r.count ? Response.json({ ok: true }) : Response.json({ error: "Note introuvable." }, { status: 404 });
}

export async function DELETE(_request: Request, { params }: Params) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const { id } = await params;
  await prisma.pinBotNote.deleteMany({ where: { id, pinbotId: g.pinbot.id } });
  return Response.json({ ok: true });
}
