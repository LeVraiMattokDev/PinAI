import { prisma } from "@/lib/prisma";
import { gardePinBot } from "@/lib/pinbot/garde";

export const dynamic = "force-dynamic";

/** Une connexion dure quelques minutes ; le navigateur la rouvre seul. */
const DUREE_MS = 4 * 60_000;
const POLL_MS = 700;

/**
 * Le journal du bot en direct, en Server-Sent Events.
 *
 * Le curseur est le numéro de séquence (`Last-Event-ID`, que `EventSource`
 * renvoie de lui-même à la reconnexion) : rien n'est perdu entre deux
 * connexions, rien n'est reçu deux fois. Les événements vivent en base ; on
 * les relit à intervalle court plutôt que de tenir une connexion Postgres
 * en écoute par onglet ouvert.
 */
export async function GET(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;

  const url = new URL(request.url);
  let curseur = Number(request.headers.get("last-event-id") ?? url.searchParams.get("apres") ?? 0);
  if (!Number.isFinite(curseur) || curseur < 0) curseur = 0;

  const encodeur = new TextEncoder();
  const fin = Date.now() + DUREE_MS;

  const flux = new ReadableStream<Uint8Array>({
    async start(controleur) {
      const envoyer = (texte: string) => controleur.enqueue(encodeur.encode(texte));
      envoyer("retry: 2000\n\n");
      let silence = 0;
      try {
        while (Date.now() < fin && !request.signal.aborted) {
          const evenements = await prisma.pinBotEvenement.findMany({
            where: { pinbotId: g.pinbot.id, seq: { gt: curseur } },
            orderBy: { seq: "asc" },
            take: 100,
          });
          for (const e of evenements) {
            curseur = e.seq;
            envoyer(
              `id: ${e.seq}\ndata: ${JSON.stringify({
                seq: e.seq,
                type: e.type,
                donnees: e.donnees,
                tacheId: e.tacheId,
                createdAt: e.createdAt,
              })}\n\n`
            );
          }
          // Un commentaire de temps en temps : sans lui, un proxy ferme la
          // connexion qu'il croit morte.
          silence = evenements.length > 0 ? 0 : silence + POLL_MS;
          if (silence >= 15_000) {
            envoyer(": battement\n\n");
            silence = 0;
          }
          await new Promise((r) => setTimeout(r, POLL_MS));
        }
      } catch {
        // La connexion est tombée : le navigateur reprendra au curseur.
      }
      controleur.close();
    },
  });

  return new Response(flux, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // nginx garde sinon le flux en mémoire tampon jusqu'à la fin.
      "X-Accel-Buffering": "no",
    },
  });
}
