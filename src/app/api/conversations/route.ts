import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { textesServeur } from "@/lib/langue";
import { T_API_CHAT } from "@/lib/textes/api-chat";

/** Nombre de résultats rendus par une recherche. */
const MAX_RESULTATS = 40;
/** Borne d'une page demandée explicitement, quoi qu'on réclame. */
const MAX_PAR_PAGE = 100;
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
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });

  const parametres = new URL(request.url).searchParams;
  const cherche = (parametres.get("q") ?? "").trim();

  // Pagination facultative : sans `take`, la réponse reste exactement celle
  // d'avant — la liste complète — pour ne rien casser côté navigateur. Avec
  // `take`, la réponse porte en plus le curseur de la page suivante.
  const demande = Number(parametres.get("take"));
  const take = Number.isInteger(demande) && demande > 0
    ? Math.min(demande, MAX_PAR_PAGE)
    : null;
  const curseur = parametres.get("curseur");

  // Une recherche parcourt tous les messages du compte : bornée, sinon un
  // champ de saisie qui envoie à chaque frappe suffit à occuper la base.
  if (cherche) {
    const verdict = rateLimit(`recherche:${userId}`, 30, 60 * 1000);
    if (!verdict.ok) {
      return tooManyRequests(verdict, (await textesServeur(T_API_CHAT)).rechercheTropFrequente);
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
    // `id` départage deux conversations de même date : sans lui, le curseur
    // sauterait ou répéterait des lignes d'une page à l'autre.
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    // Une page de plus est demandée : sa présence dit s'il reste une suite,
    // sans compter la table entière.
    ...(take ? { take: take + 1 } : cherche ? { take: MAX_RESULTATS } : {}),
    ...(take && curseur ? { cursor: { id: curseur }, skip: 1 } : {}),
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

  const page = take ? conversations.slice(0, take) : conversations;
  const curseurSuivant = take && conversations.length > take
    ? page[page.length - 1]?.id ?? null
    : null;

  return Response.json({
    ...(take ? { curseurSuivant } : {}),
    conversations: page.map((c) => ({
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
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });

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
