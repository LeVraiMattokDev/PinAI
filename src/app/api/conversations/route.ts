import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

/** Nombre de résultats rendus par une recherche. */
const MAX_RESULTATS = 40;
/** Ce qu'on montre du message trouvé, autour du mot cherché. */
const LONGUEUR_EXTRAIT = 120;

/**
 * Extrait centré sur le mot cherché.
 *
 * Rendre les 120 premiers caractères du message ne servirait à rien : le mot
 * cherché est le plus souvent ailleurs, et l'utilisateur ne verrait pas
 * pourquoi cette conversation lui est proposée.
 */
function extrait(texte: string, cherche: string): string {
  const position = texte.toLowerCase().indexOf(cherche.toLowerCase());
  if (position < 0) return texte.slice(0, LONGUEUR_EXTRAIT);

  const debut = Math.max(0, position - 40);
  const morceau = texte
    .slice(debut, debut + LONGUEUR_EXTRAIT)
    .replace(/\s+/g, " ")
    .trim();
  return (debut > 0 ? "…" : "") +
    morceau +
    (debut + LONGUEUR_EXTRAIT < texte.length ? "…" : "");
}

/**
 * Liste les conversations de l'utilisateur, la plus récente d'abord.
 *
 * `?q=` cherche dans les titres **et** dans les messages : passé quelques
 * dizaines de fils, un titre ne suffit plus à retrouver l'échange où l'on
 * avait parlé de telle chose. La réponse porte alors l'extrait qui a
 * déclenché la correspondance, pour qu'on sache ce qu'on va rouvrir.
 */
export async function GET(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const cherche = (new URL(request.url).searchParams.get("q") ?? "").trim();

  // Une recherche parcourt tous les messages du compte : bornée, sinon un
  // champ de saisie qui envoie à chaque frappe suffit à occuper la base.
  if (cherche) {
    const verdict = rateLimit(`recherche:${userId}`, 30, 60 * 1000);
    if (!verdict.ok) {
      return tooManyRequests(verdict, "Recherche trop fréquente.");
    }
  }

  const conversations = await prisma.conversation.findMany({
    where: cherche
      ? {
          userId,
          OR: [
            { title: { contains: cherche, mode: "insensitive" } },
            {
              messages: {
                some: { content: { contains: cherche, mode: "insensitive" } },
              },
            },
          ],
        }
      : { userId },
    orderBy: { updatedAt: "desc" },
    ...(cherche ? { take: MAX_RESULTATS } : {}),
    select: {
      id: true,
      title: true,
      updatedAt: true,
      _count: { select: { messages: true } },
      ...(cherche
        ? {
            messages: {
              where: { content: { contains: cherche, mode: "insensitive" } },
              orderBy: { createdAt: "asc" as const },
              take: 1,
              select: { content: true },
            },
          }
        : {}),
    },
  });

  return Response.json({
    conversations: conversations.map((c) => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updatedAt,
      messageCount: c._count.messages,
      extrait:
        "messages" in c && c.messages[0]
          ? extrait(c.messages[0].content, cherche)
          : null,
    })),
  });
}

const createSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  const conversation = await prisma.conversation.create({
    data: {
      userId,
      ...(parsed.success && parsed.data.title
        ? { title: parsed.data.title }
        : {}),
    },
    select: { id: true, title: true, updatedAt: true },
  });

  return Response.json({ conversation }, { status: 201 });
}
