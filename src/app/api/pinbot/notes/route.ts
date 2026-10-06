import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { gardePinBot } from "@/lib/pinbot/garde";

export async function GET() {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const notes = await prisma.pinBotNote.findMany({ where: { pinbotId: g.pinbot.id }, orderBy: { createdAt: "asc" } });
  return Response.json({ notes });
}

const corps = z.object({ contenu: z.string().trim().min(2).max(500) });

export async function POST(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Note invalide." }, { status: 400 });
  const note = await prisma.pinBotNote.create({ data: { pinbotId: g.pinbot.id, contenu: parsed.data.contenu } });
  return Response.json({ note }, { status: 201 });
}
