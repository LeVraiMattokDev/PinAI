import { z } from "zod";
import { apiGenerationMessages } from "@/lib/api-response-messages";
import {
  contexteTropLong,
  LIMITE_CONTEXTE,
  LIMITE_MESSAGES,
  MESSAGE_CONTEXTE_TROP_LONG,
  MESSAGE_TROP_DE_MESSAGES,
} from "@/lib/api-context-rules";
import { authenticateApiPrincipal } from "@/lib/api-principal";
import { EFFORTS } from "@/lib/effort";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { complete, defaultMaxTokensForProvider, estimateTokens, streamChat, type ChatMessage, type Usage, messagePourUtilisateur } from "@/lib/llm";
import { resolvePersona } from "@/lib/personas";
import { designe } from "@/lib/personas-rules";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { retrieveTeamKnowledge } from "@/lib/team-knowledge";
import { sortiePourBudget } from "@/lib/budget-rules";
import { debiterCredits, soldeDeCredits } from "@/lib/credits";
import { payeParCredits, peutDebiter, prixDeLAppel, tarifePourLAPI } from "@/lib/credits-rules";
import { quotaFor, recordUsage } from "@/lib/usage";
import { membershipFor } from "@/lib/organizations";
import { journal } from "@/lib/journal";
import { recordPinCodeProviderError, recordPinCodeRequest } from "@/lib/pincode-telemetry";
import { raisonDArret, type AppelOutil } from "@/lib/tool-calls-rules";

/** Une borne par champ, posée au niveau du total : c'est la somme qui décide. */
const texteDuContexte = z.string().max(LIMITE_CONTEXTE, MESSAGE_CONTEXTE_TROP_LONG);

/** Un appel d'outil tel que le modèle l'a rendu, et que le client renvoie. */
const appelOutil = z.object({
  id: z.string().min(1).max(256),
  type: z.literal("function").optional().default("function"),
  function: z.object({
    name: z.string().min(1).max(128),
    arguments: texteDuContexte.optional().default("{}"),
  }),
});

/**
 * Un tour de conversation.
 *
 * `tool` porte le résultat d'un outil que le client a exécuté, et un tour
 * d'assistant peut n'avoir aucun texte : il n'a fait qu'appeler des outils.
 * Refuser ces deux formes, c'est refuser le deuxième tour de tout client
 * agentique, donc la boucle entière.
 */
const inputMessage = z.object({
  role: z.enum(["user", "assistant", "tool"]),
  content: texteDuContexte.nullable().optional(),
  tool_calls: z.array(appelOutil).max(64).optional(),
  tool_call_id: z.string().min(1).max(256).optional(),
}).superRefine((message, ctx) => {
  if (message.role === "tool" && !message.tool_call_id) {
    ctx.addIssue({ code: "custom", message: "Un résultat d'outil doit porter le tool_call_id de l'appel auquel il répond." });
  }
  // Un résultat d'outil vide est un résultat : une commande qui n'écrit rien a
  // réussi, et refuser son tour ferait relancer l'appel par le modèle.
  if (message.role !== "tool" && !message.content?.length && !message.tool_calls?.length) {
    ctx.addIssue({ code: "custom", message: "Un message doit porter un contenu ou des appels d'outils." });
  }
});

/** Ce qu'un client déclare comme outil : la forme est celle d'OpenAI. */
const outilDeclare = z.object({
  type: z.literal("function").optional().default("function"),
  function: z.object({
    name: z.string().min(1).max(128),
    description: z.string().max(4_096).optional(),
    // Le schéma des paramètres appartient au client : il repart tel quel.
    parameters: z.unknown().optional(),
  }),
});

const schema = z.object({
  input: z.union([
    texteDuContexte.trim().min(1),
    z.array(inputMessage).min(1).max(LIMITE_MESSAGES, MESSAGE_TROP_DE_MESSAGES),
  ]),
  instructions: texteDuContexte.trim().min(1).optional(),
  assistant_id: z.string().min(1).nullable().optional(),
  organization_id: z.string().min(1).nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_output_tokens: z.number().int().min(64).max(8_192).optional(),
  effort: z.enum(EFFORTS).optional(),
  tools: z.array(outilDeclare).max(128).optional(),
  tool_choice: z.union([
    z.enum(["auto", "none", "required"]),
    z.object({ type: z.literal("function"), function: z.object({ name: z.string().min(1).max(128) }) }),
  ]).optional(),
  parallel_tool_calls: z.boolean().optional(),
  stream: z.boolean().optional().default(false),
  session_id: z.string().min(1).max(256).optional(),
  pincode_task_id: z.string().uuid().optional(),
}).superRefine((value, ctx) => {
  // Les consignes comptent dans le même budget que la conversation : c'est leur
  // somme que le fournisseur doit tenir, et un client agentique met l'essentiel
  // de son contexte dans les consignes.
  if (contexteTropLong(value)) ctx.addIssue({ code: "custom", path: ["input"], message: MESSAGE_CONTEXTE_TROP_LONG });
});

function normalizedInput(input: z.infer<typeof schema>["input"]): ChatMessage[] {
  if (typeof input === "string") return [{ role: "user", content: input }];
  return input.map((message) => ({
    role: message.role,
    // `null` plutôt que `""` : c'est ce qu'attend le contrat OpenAI pour un
    // tour qui n'a fait qu'appeler des outils. Un résultat d'outil, lui, porte
    // toujours une chaîne, fût-elle vide.
    content: message.content ?? (message.role === "tool" ? "" : null),
    ...(message.tool_calls?.length ? { tool_calls: message.tool_calls } : {}),
    ...(message.tool_call_id ? { tool_call_id: message.tool_call_id } : {}),
  }));
}

function lastUserText(messages: ChatMessage[]) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role === "user" && typeof message.content === "string") return message.content;
  }
  return "";
}

/**
 * La génération, pour tous les accès.
 *
 * Vit ici plutôt que dans la route parce qu'il y a maintenant deux portes :
 * `/v1/responses`, le dialecte PinAI que PinCode parle, et
 * `/v1/chat/completions`, le dialecte OpenAI que parlent les clients du
 * commerce. Les deux passent par cette fonction — l'autorisation, les deux
 * bourses, le contrôle avant appel et la facturation ne se réécrivent pas une
 * seconde fois, où elles divergeraient en silence.
 *
 * La provenance est déterminée par le credential côté serveur, jamais par le
 * corps reçu.
 */
export async function genererReponse(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: { message: "Accès invalide ou révoqué.", type: "authentication_error" } }, { status: 401 });
  if (!principal.scopes.includes("ai.generate")) return Response.json({ error: { message: "Cet accès n'autorise pas la génération.", type: "permission_error" } }, { status: 403 });

  const perCredential = rateLimit(`response:${principal.kind}:${principal.id}`, 30, 60_000);
  if (!perCredential.ok) return tooManyRequests(perCredential, "Trop de requêtes pour cet accès.", "api");
  const perUser = rateLimit(`response-user:${principal.userId}`, 60, 60_000);
  if (!perUser.ok) return tooManyRequests(perUser, "Trop de requêtes pour ce compte.", "api");
  const perIp = rateLimit(`response-ip:${clientIp(request)}`, 120, 60_000);
  if (!perIp.ok) return tooManyRequests(perIp, "Trop de requêtes depuis cette connexion.", "api");

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: { message: parsed.error.issues[0]?.message ?? "Requête invalide.", type: "invalid_request_error" } }, { status: 400 });

  const entitlement = await resolveUserEntitlement(principal.userId);
  // Le compte PinAI connecté consomme le forfait. Toutes les clés API,
  // même destinées à PinCode, et les intégrations utilisent les crédits.
  // La provenance reste disponible séparément pour le suivi des tâches.
  const auxCredits = payeParCredits(principal.source, principal.kind);
  const quota = auxCredits ? null : await quotaFor(principal.userId);
  if (quota?.exceeded) return Response.json({ error: { message: "La limite incluse dans le forfait est atteinte.", type: "quota_error" } }, { status: 402 });
  if (parsed.data.organization_id && !principal.scopes.includes("team_knowledge.read")) return Response.json({ error: { message: "Cet accès n'autorise pas les connaissances d'équipe.", type: "permission_error" } }, { status: 403 });
  if (parsed.data.organization_id && !(await membershipFor(parsed.data.organization_id, principal.userId))) return Response.json({ error: { message: "Cet accès n'appartient pas à cette équipe.", type: "permission_error" } }, { status: 403 });

  const persona = await resolvePersona(parsed.data.assistant_id ?? null, entitlement.planId);
  // Le client a-t-il bien obtenu l'assistant qu'il demandait ? La comparaison
  // passe par `designe` pour accepter indifféremment le slug annoncé par
  // /v1/models et le cuid que les anciennes sessions ont enregistré.
  const demandeServie =
    parsed.data.assistant_id != null &&
    persona.id != null &&
    persona.slug != null &&
    designe({ id: persona.id, slug: persona.slug }, parsed.data.assistant_id);
  if (principal.source === "PINCODE" && !demandeServie) {
    return Response.json({ error: { message: "Ce modèle n'est plus disponible. Choisissez un modèle autorisé avec /model.", type: "model_unavailable" } }, { status: 403 });
  }
  // Un assistant demandé mais introuvable, privé ou hors forfait retombait en
  // silence sur un autre : le développeur payait des jetons pour un assistant
  // qu'il n'avait pas demandé, sans rien dans la réponse pour le lui dire. La
  // repli reste la bonne réponse quand aucun assistant n'est demandé — une
  // conversation ne doit pas casser —, jamais quand un nom a été donné.
  if (parsed.data.assistant_id != null && !demandeServie) {
    return Response.json({ error: { message: "Cet assistant n'existe pas, ou n'est pas ouvert à cet accès. Les assistants appelables sont listés par GET /api/v1/models.", type: "model_unavailable" } }, { status: 404 });
  }
  if (parsed.data.pincode_task_id && principal.source !== "PINCODE") {
    return Response.json({ error: { message: "Ce suivi est réservé à PinCode.", type: "invalid_request_error" } }, { status: 400 });
  }
  const inputMessages = normalizedInput(parsed.data.input);
  const query = lastUserText(inputMessages);
  if (!query.trim()) return Response.json({ error: { message: "Un message utilisateur est requis.", type: "invalid_request_error" } }, { status: 400 });
  const knowledge = parsed.data.organization_id ? await retrieveTeamKnowledge(principal.userId, query, parsed.data.organization_id) : { context: "", sources: [] };
  const messages = apiGenerationMessages({
    source: principal.source,
    personaIdentity: persona.identity,
    instructions: parsed.data.instructions,
    knowledgeContext: knowledge.context,
    inputMessages,
  });
  const options = {
    messages,
    llmProvider: persona.llmProvider,
    model: persona.model,
    provider: persona.provider,
    temperature: parsed.data.temperature ?? persona.temperature,
    maxTokens: parsed.data.max_output_tokens ?? Math.min(8_192, defaultMaxTokensForProvider(persona.llmProvider) ?? 8_192),
    effort: parsed.data.effort ?? persona.effort,
    // Les outils appartiennent au client : PinAI n'en exécute aucun, il porte
    // la déclaration jusqu'au modèle et rend les appels décidés.
    ...(parsed.data.tools?.length
      ? {
          tools: parsed.data.tools,
          ...(parsed.data.tool_choice != null ? { toolChoice: parsed.data.tool_choice } : {}),
          ...(parsed.data.parallel_tool_calls != null ? { parallelToolCalls: parsed.data.parallel_tool_calls } : {}),
        }
      : {}),
    signal: request.signal,
  };
  // Le plafond réellement envoyé au fournisseur est aussi celui du contrôle.
  // Près de la limite, une réponse plus courte reste possible : réserver
  // systématiquement 8 192 jetons bloquait un quota encore utilisable.
  // Les déclarations d'outils entrent dans le contexte facturé : les oublier
  // sous-estimait l'appel d'un client agentique, dont elles font l'essentiel.
  const jetonsEntree = estimateTokens(JSON.stringify(messages) + JSON.stringify(parsed.data.tools ?? []));
  const sortieMax = options.maxTokens;

  if (quota) {
    options.maxTokens = sortiePourBudget(jetonsEntree, sortieMax, persona.coefficient, quota.used, quota.limit);
    if (options.maxTokens === 0) {
      return Response.json({ error: { message: "Le quota restant ne suffit pas pour traiter ce contexte. Réduisez-le ou commencez une nouvelle conversation.", type: "quota_error" } }, { status: 402 });
    }
  } else {
    // Même raisonnement côté crédits, et la même estimation pessimiste : on
    // vérifie qu'on peut payer l'appel avant de le lancer, pas seulement que
    // le solde est encore positif.
    if (!tarifePourLAPI(persona)) {
      return Response.json({ error: { message: "Cet assistant n'est pas ouvert à l'API. Les assistants facturables et leurs tarifs sont listés par GET /api/v1/models et dans la console, page Modèles.", type: "model_unavailable" } }, { status: 403 });
    }
    const prixMaximum = prixDeLAppel(jetonsEntree, sortieMax, persona.prixEntreeMicros, persona.prixSortieMicros);
    if (!peutDebiter(await soldeDeCredits(principal.userId), prixMaximum)) {
      return Response.json({ error: { message: "Crédits insuffisants pour cette demande. Rechargez votre solde depuis la console.", type: "insufficient_credits" } }, { status: 402 });
    }
  }

  const trackRequest = () => principal.source === "PINCODE"
    ? recordPinCodeRequest(principal.userId, parsed.data.pincode_task_id, persona).catch((error) => journal.avert("Suivi d'un appel PinCode impossible", error))
    : Promise.resolve();

  /**
   * Ce qui reste, dans l'unité de la bourse utilisée.
   *
   * Un pourcentage pour le forfait — c'est ce que PinCode lit pour s'arrêter
   * avant de dépasser — et un solde en micro-euros pour les crédits, où un
   * pourcentage ne voudrait rien dire : il n'y a pas de plafond, seulement ce
   * qu'on a mis. Les deux clés coexistent pour qu'un client existant ne voie
   * pas sa réponse changer de forme.
   */
  const restant = async () => {
    if (auxCredits) {
      return { remaining_percent: null, credits_remaining_micros: await soldeDeCredits(principal.userId) };
    }
    const apres = await quotaFor(principal.userId);
    return { remaining_percent: apres.unlimited ? null : Math.max(0, 100 - apres.percent) };
  };

  /**
   * Compte l'appel au réel et débite les crédits correspondants.
   * Le contrôle préalable est une estimation, pas une réservation : un
   * débit refusé laisse le solde inchangé, et la génération a déjà eu lieu.
   * La réservation atomique entre appels simultanés reste à mettre en place
   * avec une reprise des réservations abandonnées après interruption.
   */
  const facturer = async (usage: Usage) => {
    const prixMicros = auxCredits
      ? prixDeLAppel(usage.promptTokens, usage.completionTokens, persona.prixEntreeMicros, persona.prixSortieMicros)
      : 0;
    if (prixMicros > 0) {
      await debiterCredits(principal.userId, prixMicros, `Appel API · ${persona.name}`)
        .catch((error) => journal.erreur("Débit de crédits impossible", error));
    }
    await recordUsage(principal.userId, "CHAT", persona.model, usage, persona.coefficient, principal.source, prixMicros, auxCredits);
  };

  if (parsed.data.stream) {
    const cancellation = new AbortController();
    const signal = AbortSignal.any([request.signal, cancellation.signal]);
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: Record<string, unknown>) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        let output = "";
        let finishReason = "stop";
        let appels: AppelOutil[] = [];
        // Un client qui coupe le flux a tout de même fait produire — et
        // facturer — des jetons : `onUsage` les compte quoi qu'il arrive.
        let comptabilisation: Promise<void> = Promise.resolve();
        try {
          signal.throwIfAborted();
          send({ type: "response.created", session_id: parsed.data.session_id ?? null });
          await trackRequest();
          signal.throwIfAborted();
          const onUsage = (usage: Usage) => {
            comptabilisation = facturer(usage);
          };
          for await (const chunk of streamChat({ ...options, signal, onUsage })) {
            if (chunk.type === "usage") { finishReason = chunk.finish ?? "stop"; continue; }
            if (chunk.type === "reasoning") continue;
            // Un appel d'outil ne part qu'entier : un argument JSON coupé en
            // deux n'est pas exécutable, et le client ne l'affiche pas.
            if (chunk.type === "tool_calls") { appels = chunk.value; send({ type: "response.tool_calls", tool_calls: chunk.value }); continue; }
            output += chunk.value;
            send({ type: "response.output_text.delta", delta: chunk.value });
          }
          await comptabilisation;
          finishReason = raisonDArret(finishReason, appels);
          // Un tour qui n'appelle que des outils n'a pas de texte : ce n'est pas
          // une réponse vide, c'est le tour de parole du client.
          if (!output.trim() && appels.length === 0 && finishReason !== "content_filter") throw new Error("Réponse vide du fournisseur.");
          send({ type: "response.completed", response: { output_text: output, finish_reason: finishReason, ...(appels.length ? { tool_calls: appels } : {}), sources: knowledge.sources.map((source) => ({ name: source.name, page: source.page })) }, usage: await restant() });
        } catch (error) {
          if (!signal.aborted) await recordPinCodeProviderError(principal.userId, parsed.data.pincode_task_id, error)
            .catch((telemetryError) => journal.avert("Erreur PinCode non enregistrée", telemetryError));
          if (!signal.aborted) send({ type: "error", error: { message: messagePourUtilisateur(error), type: "provider_error" } });
        } finally {
          await comptabilisation;
          try { controller.close(); } catch { /* Le client a déjà fermé le flux. */ }
        }
      },
      cancel(reason) { cancellation.abort(reason); },
    });
    return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
  }

  try {
    request.signal.throwIfAborted();
    await trackRequest();
    request.signal.throwIfAborted();
    const generated = await complete(options);
    await facturer(generated.usage);
    if (!generated.text.trim() && generated.toolCalls.length === 0 && generated.finish !== "content_filter") throw new Error("Réponse vide du fournisseur.");
    return Response.json({
      id: `resp_${crypto.randomUUID().replaceAll("-", "")}`,
      object: "response",
      output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: generated.text }], ...(generated.toolCalls.length ? { tool_calls: generated.toolCalls } : {}) }],
      output_text: generated.text,
      ...(generated.toolCalls.length ? { tool_calls: generated.toolCalls } : {}),
      finish_reason: raisonDArret(generated.finish, generated.toolCalls),
      sources: knowledge.sources.map((source) => ({ name: source.name, page: source.page })),
      usage: await restant(),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (!request.signal.aborted) await recordPinCodeProviderError(principal.userId, parsed.data.pincode_task_id, error)
      .catch((telemetryError) => journal.avert("Erreur PinCode non enregistrée", telemetryError));
    return Response.json({ error: { message: messagePourUtilisateur(error), type: "provider_error" } }, { status: 502 });
  }
}
