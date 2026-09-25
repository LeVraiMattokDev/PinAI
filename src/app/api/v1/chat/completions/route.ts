import { z } from "zod";
import { LIMITE_MESSAGES, MESSAGE_TROP_DE_MESSAGES } from "@/lib/api-context-rules";
import { genererReponse } from "@/lib/api-generation";
import {
  completionOpenAI,
  deltaAppels,
  identifiantDeCompletion,
  morceauOpenAI,
  plafondDeSortie,
  traduireMessages,
} from "@/lib/openai-compat-rules";
import type { AppelOutil } from "@/lib/tool-calls-rules";

/** Cette route transporte du texte. Ignorer une image ferait facturer une
 * réponse à laquelle il manque une partie de la demande. */
const morceau = z.object({ type: z.literal("text").optional(), text: z.string() }).nullable();

/** Un appel rejoué par le client : la validation fine est côté génération. */
const appelOutil = z.object({
  id: z.string().min(1),
  type: z.literal("function").optional(),
  function: z.object({ name: z.string().min(1), arguments: z.string().optional() }),
});

const message = z.object({
  role: z.enum(["system", "developer", "user", "assistant", "tool"]),
  content: z.union([z.string(), z.array(morceau), z.null()]).optional(),
  tool_calls: z.array(appelOutil).nullish(),
  tool_call_id: z.string().min(1).nullish(),
  // `function_call` est l'ancêtre déprécié de `tool_calls`, et aucun client
  // actuel n'en dépend : le refuser reste plus honnête que de l'ignorer.
  function_call: z.never().nullish(),
});

const schema = z.object({
  model: z.string().trim().min(1),
  messages: z.array(message).min(1).max(LIMITE_MESSAGES, MESSAGE_TROP_DE_MESSAGES),
  temperature: z.number().min(0).max(2).optional(),
  // Les deux noms coexistent : `max_tokens` est déprécié chez OpenAI mais
  // reste ce que la majorité des clients installés envoient.
  max_tokens: z.number().nullable().optional(),
  max_completion_tokens: z.number().nullable().optional(),
  stream: z.boolean().optional().default(false),
  tools: z.array(z.object({
    type: z.literal("function").optional(),
    function: z.object({ name: z.string().min(1), description: z.string().optional(), parameters: z.unknown().optional() }),
  })).nullish(),
  functions: z.array(z.unknown()).max(0, "Les appels de fonctions ne sont pas pris en charge.").nullish(),
  tool_choice: z.union([
    z.enum(["auto", "none", "required"]),
    z.object({ type: z.literal("function"), function: z.object({ name: z.string().min(1) }) }),
  ]).nullish(),
  parallel_tool_calls: z.boolean().nullish(),
  function_call: z.literal("none").nullish(),
  response_format: z.object({ type: z.literal("text") }).nullish(),
  n: z.literal(1).nullish(),
});

function erreur(message: string, type: string, status: number, param?: string) {
  return Response.json({ error: { message, type, ...(param ? { param } : {}) } }, {
    status, headers: { "Cache-Control": "private, no-store" },
  });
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
    const issue = parsed.error.issues[0];
    const param = issue?.path.join(".");
    return erreur(`${param ? `${param} : ` : ""}${issue?.message ?? "Requête invalide."}`, "invalid_request_error", 400, param);
  }

  const { instructions, input } = traduireMessages(parsed.data.messages);
  if (input.length === 0) return erreur("Un message utilisateur est requis.", "invalid_request_error", 400);

  const corps = {
    input,
    ...(instructions ? { instructions } : {}),
    assistant_id: parsed.data.model,
    ...(parsed.data.tools?.length ? { tools: parsed.data.tools } : {}),
    ...(parsed.data.tools?.length && parsed.data.tool_choice != null ? { tool_choice: parsed.data.tool_choice } : {}),
    ...(parsed.data.parallel_tool_calls != null ? { parallel_tool_calls: parsed.data.parallel_tool_calls } : {}),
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
    const data = (await reponse.json()) as { output_text?: string; finish_reason?: string; tool_calls?: AppelOutil[] };
    return Response.json(completionOpenAI(entete, data.output_text ?? "", data.finish_reason, data.tool_calls ?? []), {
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
          type?: string; delta?: string; error?: unknown; tool_calls?: AppelOutil[];
          response?: { finish_reason?: string };
        };
        if (evenement.type === "response.output_text.delta") envoyer(morceauOpenAI(entete, { content: evenement.delta ?? "" }));
        // Les appels partent en un seul morceau, complets : le client accumule
        // par `index`, et un argument JSON n'est exécutable qu'entier.
        else if (evenement.type === "response.tool_calls") envoyer(morceauOpenAI(entete, { tool_calls: deltaAppels(evenement.tool_calls ?? []) }));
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
