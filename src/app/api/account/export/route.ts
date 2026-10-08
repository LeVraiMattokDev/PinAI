import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

/**
 * Export des données personnelles, en JSON, téléchargé directement.
 *
 * Les images jointes sont incluses telles qu'elles sont stockées : c'est ce
 * que nous détenons, donc c'est ce que l'export doit contenir.
 */
export async function GET() {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });

  // Un export peut être volumineux : trois par heure suffisent.
  const verdict = rateLimit(`export:${userId}`, 3, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(
      verdict,
      t.exportsRecents
    );
  }

  const [user, entitlement] = await Promise.all([prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      plan: { select: { name: true, slug: true } },
      memories: {
        orderBy: { createdAt: "asc" },
        select: {
          key: true,
          content: true,
          source: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      // PinBot : son fil, ce qu'il a retenu et ses routines. Le journal
      // d'activité technique n'en fait pas partie : il décrit le travail du bot,
      // pas des données que l'utilisateur a confiées.
      pinbot: {
        select: {
          nom: true,
          consignes: true,
          createdAt: true,
          messages: { orderBy: { createdAt: "asc" }, select: { role: true, contenu: true, createdAt: true } },
          notes: { orderBy: { createdAt: "asc" }, select: { contenu: true, createdAt: true } },
          routines: { orderBy: { createdAt: "asc" }, select: { nom: true, consigne: true, crons: true, fuseau: true, active: true, createdAt: true } },
        },
      },
      conversations: {
        orderBy: { createdAt: "asc" },
        select: {
          title: true,
          createdAt: true,
          updatedAt: true,
          messages: {
            orderBy: { createdAt: "asc" },
            select: {
              role: true,
              content: true,
              images: true,
              createdAt: true,
            },
          },
        },
      },
    },
  }), resolveUserEntitlement(userId)]);

  if (!user) {
    return Response.json({ error: t.compteIntrouvable }, { status: 404 });
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    service: "PinAI, ai.pinstudio.ch",
    account: {
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      plan: entitlement.plan?.name ?? null,
    },
    memories: user.memories,
    conversations: user.conversations,
    pinbot: user.pinbot,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="pinai-donnees-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
