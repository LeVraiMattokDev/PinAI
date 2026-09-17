import { z } from "zod";
import { genererReponse } from "@/lib/api-generation";
import {
  completionOpenAI,
  identifiantDeCompletion,
  morceauOpenAI,
  plafondDeSortie,
  traduireMessages,
} from "@/lib/openai-compat-rules";

/** Un morceau de contenu typé. Les clés inconnues sont ignorées, pas refusées :
 * chaque client en ajoute, et aucune ne change le texte. */
const morceau = z.object({ type: z.string().optional(), text: z.string().optional() }).nullable();

const message = z.object({
  role: z.string().trim().min(1),
  content: z.union([z.string(), z.array(morceau), z.null()]).optional(),
});

const schema = z.object({
  model: z.string().trim().min(1),
  messages: z.array(message).min(1).max(160),
  temperature: z.number().min(0).max(2).optional(),
  // Les deux noms coexistent : `max_tokens` est déprécié chez OpenAI mais
  // reste ce que la majorité des clients installés envoient.
  max_tokens: z.number().nullable().optional(),
  max_completion_tokens: z.number().nullable().optional(),
  stream: z.boolean().optional().default(false),
});

function erreur(message: string, type: string, status: number) {
  return Response.json({ error: { message, type } }, { status });
}

/**
 * Le dialecte OpenAI.
 *
 * Existe parce qu'un client du commerce chargeait bien `/v1/models` — la liste
 * a la forme attendue — puis appelait `/v1/chat/completions` et recevait un
 * 404. La liste s'affichait, rien ne répondait.
 *
 * Cette route ne décide de rien : elle traduit, appelle `genererReponse`, et
 * retraduit. L'autorisation, les deux bourses, le contrôle avant appel et la
 * facturation restent au même endroit que pour `/v1/responses`.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return erreur(parsed.error.issues[0]?.message ?? "Requête invalide.", "invalid_request_error", 400);
  }

  const { instructions, input } = traduireMessages(parsed.data.messages);
  if (input.length === 0) return erreur("Un message utilisateur est requis.", "invalid_request_error", 400);

  const corps = {
    input,
    ...(instructions ? { instructions } : {}),
    assistant_id: parsed.data.model,
    ...(parsed.data.temperature != null ? { temperature: parsed.data.temperature } : {}),
    ...(() => {
      const plafond = plafondDeSortie(parsed.data.max_completion_tokens ?? parsed.data.max_tokens);
      return plafond != null ? { max_output_tokens: plafond } : {};
    })(),
    stream: parsed.data.stream,
  };

  // Les en-têtes repartent tels quels : c'est là que vivent le jeton et
  // l'adresse d'origine, dont dépendent l'authentification et les limites de
  // débit. Seule la longueur est retirée — elle décrivait l'autre corps.
  const entetes = new Headers(request.headers);
  entetes.delete("content-length");
  entetes.set("content-type", "application/json");

  const reponse = await genererReponse(
    new Request(new URL("/api/v1/responses", request.url), {
      method: "POST",
      headers: entetes,
      body: JSON.stringify(corps),
      signal: request.signal,
    }),
  );

  // Les erreurs ont déjà la forme `{ error: { message, type } }`, celle que ces
  // clients lisent : les retraduire n'ajouterait qu'une occasion de perdre le
  // message utile, et le code de statut avec.
  if (!reponse.ok || !reponse.body) return reponse;

  const entete = {
    id: identifiantDeCompletion(crypto.randomUUID()),
    modele: parsed.data.model,
    cree: Math.floor(Date.now() / 1000),
  };

  if (!parsed.data.stream) {
    const data = (await reponse.json()) as { output_text?: string };
    return Response.json(completionOpenAI(entete, data.output_text ?? ""));
  }

  const encodeur = new TextEncoder();
  const flux = new ReadableStream<Uint8Array>({
    async start(controller) {
      const envoyer = (objet: unknown) => controller.enqueue(encodeur.encode(`data: ${JSON.stringify(objet)}\n\n`));
      const lecteur = reponse.body!.getReader();
      const decodeur = new TextDecoder();
      let reste = "";
      try {
        envoyer(morceauOpenAI(entete, { role: "assistant" }));
        for (;;) {
          const { done, value } = await lecteur.read();
          if (done) break;
          reste += decodeur.decode(value, { stream: true });
          const lignes = reste.split("\n");
          // La dernière tranche peut être une ligne coupée en deux paquets :
          // elle attend la suite plutôt que d'être analysée à moitié.
          reste = lignes.pop() ?? "";
          for (const ligne of lignes) {
            if (!ligne.trim()) continue;
            let evenement: { type?: string; delta?: string; error?: unknown };
            try {
              evenement = JSON.parse(ligne);
            } catch {
              continue;
            }
            if (evenement.type === "response.output_text.delta") envoyer(morceauOpenAI(entete, { content: evenement.delta ?? "" }));
            else if (evenement.type === "error") envoyer({ error: evenement.error });
          }
        }
        envoyer(morceauOpenAI(entete, {}, true));
      } finally {
        controller.enqueue(encodeur.encode("data: [DONE]\n\n"));
        try { controller.close(); } catch { /* Le client a déjà fermé le flux. */ }
      }
    },
    cancel() { reponse.body!.cancel().catch(() => { /* Déjà fermé. */ }); },
  });

  return new Response(flux, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
