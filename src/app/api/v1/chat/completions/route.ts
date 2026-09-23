import { z } from "zod";
import { genererReponse } from "@/lib/api-generation";
import { erreursEnFrancais, refusDeValidation, requeteInvalide } from "@/lib/api-erreurs-rules";
import { EFFORTS } from "@/lib/effort";
import {
  completionOpenAI,
  identifiantDeCompletion,
  morceauOpenAI,
  plafondDeSortie,
  traduireMessages,
} from "@/lib/openai-compat-rules";

/** Cette route transporte du texte. Ignorer une image ou un outil ferait
 * facturer une réponse à laquelle il manque une partie de la demande. */
const morceau = z.object({ type: z.literal("text").optional(), text: z.string() }).nullable();

const message = z.object({
  role: z.enum(["system", "developer", "user", "assistant"]),
  content: z.union([z.string(), z.array(morceau), z.null()]).optional(),
  tool_calls: z.array(z.unknown()).max(0, "Les appels d'outils ne sont pas pris en charge.").nullish(),
  function_call: z.never().nullish(),
});

const schema = z.object({
  model: z.string().trim().min(1),
  messages: z.array(message).min(1).max(160),
  // `null` est la valeur que plusieurs clients envoient pour « par défaut ».
  temperature: z.number().min(0).max(2).nullish(),
  // Les deux noms coexistent : `max_tokens` est déprécié chez OpenAI mais
  // reste ce que la majorité des clients installés envoient.
  max_tokens: z.number().nullable().optional(),
  max_completion_tokens: z.number().nullable().optional(),
  stream: z.boolean().nullish(),
  reasoning_effort: z.enum(EFFORTS).nullish(),
  tools: z.array(z.unknown()).max(0, "Les appels d'outils ne sont pas pris en charge.").nullish(),
  functions: z.array(z.unknown()).max(0, "Les appels de fonctions ne sont pas pris en charge.").nullish(),
  tool_choice: z.literal("none").nullish(),
  function_call: z.literal("none").nullish(),
  response_format: z.object({ type: z.literal("text") }).nullish(),
  n: z.literal(1).nullish(),
});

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
  // La traduction a lieu une fois la clé vérifiée : un appelant sans accès
  // reçoit un 401, quel que soit l'état de son corps.
  const traduite: { demande?: z.infer<typeof schema> } = {};
  const reponse = await genererReponse(request, (brut) => {
    const parsed = schema.safeParse(brut, erreursEnFrancais);
    if (!parsed.success) return { refus: refusDeValidation(parsed.error) };
    const { instructions, input } = traduireMessages(parsed.data.messages);
    if (input.length === 0) return { refus: requeteInvalide("Un message utilisateur est requis.", "messages") };
    traduite.demande = parsed.data;
    const plafond = plafondDeSortie(parsed.data.max_completion_tokens ?? parsed.data.max_tokens);
    return {
      corps: {
        input,
        ...(instructions ? { instructions } : {}),
        assistant_id: parsed.data.model,
        ...(parsed.data.temperature != null ? { temperature: parsed.data.temperature } : {}),
        ...(plafond != null ? { max_output_tokens: plafond } : {}),
        ...(parsed.data.reasoning_effort ? { effort: parsed.data.reasoning_effort } : {}),
        stream: parsed.data.stream ?? false,
      },
    };
  });
  const demande = traduite.demande;

  // Les erreurs ont déjà la forme `{ error: { message, type } }`, celle que ces
  // clients lisent : les retraduire n'ajouterait qu'une occasion de perdre le
  // message utile, et le code de statut avec.
  if (!reponse.ok || !reponse.body || !demande) return reponse;

  const entete = {
    id: identifiantDeCompletion(crypto.randomUUID()),
    modele: demande.model,
    cree: Math.floor(Date.now() / 1000),
  };

  if (!demande.stream) {
    const data = (await reponse.json()) as { output_text?: string; finish_reason?: string };
    return Response.json(completionOpenAI(entete, data.output_text ?? "", data.finish_reason), {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const encodeur = new TextEncoder();
  const lecteur = reponse.body.getReader();
  let annule = false;
  const flux = new ReadableStream<Uint8Array>({
    async start(controller) {
      const envoyer = (objet: unknown) => {
        if (!annule) controller.enqueue(encodeur.encode(`data: ${JSON.stringify(objet)}\n\n`));
      };
      const decodeur = new TextDecoder();
      let reste = "";
      let termine = false;
      const consommer = (ligne: string) => {
        if (!ligne.trim() || termine || annule) return;
        const evenement = JSON.parse(ligne) as {
          type?: string; delta?: string; error?: unknown; response?: { finish_reason?: string };
        };
        if (evenement.type === "response.output_text.delta") envoyer(morceauOpenAI(entete, { content: evenement.delta ?? "" }));
        else if (evenement.type === "response.completed") {
          termine = true;
          envoyer(morceauOpenAI(entete, {}, true, evenement.response?.finish_reason));
        } else if (evenement.type === "error") {
          termine = true;
          envoyer({ error: evenement.error });
        }
      };
      try {
        envoyer(morceauOpenAI(entete, { role: "assistant" }));
        while (!termine && !annule) {
          const { done, value } = await lecteur.read();
          if (annule) break;
          reste += decodeur.decode(value, { stream: !done });
          const lignes = reste.split("\n");
          // La dernière tranche peut être une ligne coupée en deux paquets :
          // elle attend la suite plutôt que d'être analysée à moitié.
          reste = lignes.pop() ?? "";
          for (const ligne of lignes) consommer(ligne);
          if (done) { consommer(reste); break; }
        }
        if (!termine && !annule) throw new Error("Flux interrompu avant response.completed.");
      } catch {
        envoyer({ error: { message: "La réponse a été interrompue avant sa fin. Réessayez.", type: "provider_error" } });
      } finally {
        await lecteur.cancel().catch(() => {});
        lecteur.releaseLock();
        if (!annule) {
          controller.enqueue(encodeur.encode("data: [DONE]\n\n"));
          controller.close();
        }
      }
    },
    // Le corps est verrouillé par getReader : seule l'annulation du lecteur
    // atteint la génération et interrompt les jetons encore en cours.
    async cancel(reason) {
      annule = true;
      await lecteur.cancel(reason).catch(() => {});
    },
  });

  return new Response(flux, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
