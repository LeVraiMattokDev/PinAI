import { textes } from "@/lib/textes";

/**
 * La référence de l'API, `/console/documentation`.
 *
 * Seule la prose se traduit : les routes, les champs, les en-têtes et les
 * exemples de code restent dans la page, identiques dans les deux langues,
 * parce que c'est le contrat de l'API et qu'il n'a qu'une version.
 *
 * Les paragraphes portent un balisage minimal, rendu par la page :
 * `code`, **gras**, *italique*. Il évite de couper une phrase en morceaux
 * dont l'ordre ne serait pas le même d'une langue à l'autre.
 */

type Ligne = { nom: string; type: string; detail: string };
type Colonnes = [string, string, string];

type Doc = {
  metaTitre: string;
  metaDescription: string;
  titre: string;
  sous: string;
  sommaireAria: string;
  sommaire: {
    demarrage: string;
    authentification: string;
    "chat-completions": string;
    responses: string;
    modeles: string;
    utilisation: string;
    facturation: string;
    erreurs: string;
    limites: string;
  };
  colonnesChamps: Colonnes;
  demarrage: { titre: string; sous: string; client: string };
  authentification: {
    titre: string;
    sous: string;
    texte: string;
    colonnes: Colonnes;
    lignes: Ligne[];
    encadreTitre: string;
    encadre: string;
  };
  chat: {
    titre: string;
    sous: string;
    lignes: Ligne[];
    fonctionsTitre: string;
    fonctions: string;
    outilsTitre: string;
    outils: string;
    system: string;
    usageTitre: string;
    usage: string;
    flux: string;
  };
  responses: { titre: string; sous: string; lignes: Ligne[]; sources: string; flux: string; outils: string };
  modeles: { titre: string; sous: string; texte: string };
  utilisation: { titre: string; sous: string; lignes: Ligne[] };
  facturation: {
    titre: string;
    sous: string;
    colonnes: Colonnes;
    lignes: Ligne[];
    texte: string;
    encadreTitre: string;
    encadre: string;
  };
  erreurs: { titre: string; sous: string; colonnes: Colonnes; lignes: Ligne[] };
  limites: { titre: string; sous: string; colonnes: Colonnes; lignes: Ligne[]; texte: string };
};

export const T_DOC_API = textes<Doc>(
  {
    metaTitre: "Documentation de l'API",
    metaDescription:
      "Référence de l'API PinAI : authentification par clé, dialecte compatible OpenAI, dialecte natif, catalogue d'assistants, facturation et erreurs.",
    titre: "Documentation de l'API",
    sous: "Une seule adresse de base, deux dialectes : Chat Completions pour les échanges textuels des clients compatibles OpenAI, et le dialecte natif pour les options propres à PinAI.",
    sommaireAria: "Sommaire",
    sommaire: {
      demarrage: "Démarrage",
      authentification: "Authentification",
      "chat-completions": "Dialecte OpenAI",
      responses: "Dialecte PinAI",
      modeles: "Assistants",
      utilisation: "Utilisation",
      facturation: "Facturation",
      erreurs: "Erreurs",
      limites: "Limites",
    },
    colonnesChamps: ["Champ", "Type", "Détail"],
    demarrage: {
      titre: "Démarrage",
      sous: "Tout part de la même adresse. Une clé se crée dans Clés API ; elle ne s'affiche qu'une fois.",
      client:
        "Dans un client compatible OpenAI — éditeur, extension, bibliothèque —, renseignez cette adresse comme *base URL* et votre clé comme *API key*. Sélectionnez le mode Chat Completions textuel.",
    },
    authentification: {
      titre: "Authentification",
      sous: "Un en-tête Bearer, sur toutes les routes. Il n'y a pas de clé publique : une clé PinAI s'utilise depuis un serveur, jamais depuis un navigateur ni une application mobile distribuée.",
      texte:
        "Une clé porte les autorisations que vous lui donnez, et rien de plus. La génération exige `ai.generate` ; les connaissances d'équipe exigent en plus `team_knowledge.read`.",
      colonnes: ["Autorisation", "Donne accès à", "Routes"],
      lignes: [
        { nom: "ai.generate", type: "Génération", detail: "Les deux dialectes, le catalogue et l'utilisation." },
        { nom: "team_knowledge.read", type: "Connaissances", detail: "Le champ organization_id, qui joint les documents d'une équipe à la demande." },
        { nom: "profile.read", type: "Profil", detail: "Réservée aux intégrations OAuth." },
        { nom: "team.read", type: "Équipes", detail: "Réservée aux intégrations OAuth." },
      ],
      encadreTitre: "Clé API : crédits prépayés ; compte PinAI : quota du forfait",
      encadre:
        "Toutes les clés API se paient sur vos crédits prépayés, y compris celles destinées à **PinCode**. La destination PinCode permet le suivi de ses tâches et ne change pas la facturation. Pour utiliser le quota de votre forfait dans PinCode, connectez votre compte PinAI dans le navigateur.",
    },
    chat: {
      titre: "Dialecte OpenAI",
      sous: "La route que connaissent les clients du commerce. Elle traduit vers la génération PinAI, sans rien décider d'autre.",
      lignes: [
        { nom: "model", type: "chaîne, requis", detail: "Le nom d'un assistant, par exemple bunny-1. Le catalogue est donné par GET /models." },
        { nom: "messages", type: "tableau, requis", detail: "Rôles user, assistant, system, developer et tool. content accepte une chaîne ou des morceaux { type: 'text', text }. Un message tool porte tool_call_id ; un message assistant peut porter tool_calls sans contenu. 400 messages au plus ; 400 000 caractères pour l'ensemble, consignes et outils compris." },
        { nom: "tools", type: "tableau", detail: "Vos fonctions, au format OpenAI : { type: 'function', function: { name, description, parameters } }. 128 au plus. PinAI n'exécute rien : il rend les appels décidés, vous les exécutez." },
        { nom: "tool_choice", type: "chaîne ou objet", detail: "auto, none, required, ou { type: 'function', function: { name } }. Transmis au modèle tel quel." },
        { nom: "parallel_tool_calls", type: "booléen", detail: "À false, le modèle n'appelle qu'un outil à la fois." },
        { nom: "temperature", type: "nombre", detail: "Entre 0 et 2. Sans valeur, celle de l'assistant." },
        { nom: "max_tokens", type: "entier", detail: "Alias accepté de max_completion_tokens. Ramené dans l'intervalle 64–8192 plutôt que refusé." },
        { nom: "max_completion_tokens", type: "entier", detail: "Plafond de la réponse. Même intervalle." },
        { nom: "stream", type: "booléen", detail: "false par défaut. À true, la réponse arrive en événements SSE." },
      ],
      fonctionsTitre: "Fonctions prises en charge",
      fonctions:
        "Cette route produit du texte et des appels d'outils. Les images, l'ancien `functions`, les formats JSON contraints et les demandes de plusieurs réponses sont refusés avec une erreur `400 invalid_request_error` qui indique le champ concerné.",
      outilsTitre: "Les outils sont les vôtres",
      outils:
        "PinAI n'exécute aucun outil et n'en garde aucun état : il transmet vos déclarations au modèle, puis vous rend les appels qu'il a décidés. À vous de les exécuter et de renvoyer chaque résultat dans un message `tool` portant le `tool_call_id` de l'appel. Quand le modèle appelle un outil, `finish_reason` vaut `tool_calls` et `content` vaut `null` — y compris lorsque le fournisseur, lui, avait annoncé `stop`.",
      system:
        "Les messages `system` deviennent des consignes : elles se greffent sur l'identité de l'assistant au lieu de la remplacer. Un assistant sait toujours comment il s'appelle et qui l'édite, quelles que soient vos consignes.",
      usageTitre: "Pas de champ usage",
      usage:
        "La réponse ne porte aucun décompte de jetons, et `model` renvoie le nom de l'assistant, jamais le modèle qui a répondu. Votre consommation se lit dans la console, page Utilisation, où elle est rattachée à votre compte.",
      flux:
        "En flux, les événements suivent la forme habituelle : un premier morceau portant le rôle, des morceaux de texte, un dernier portant `finish_reason`, puis `[DONE]`. La raison de fin vaut `length` si le plafond de sortie est atteint, ou `content_filter` si le fournisseur filtre la réponse. En cas de panne ou de flux incomplet, un événement `error` remplace la fin réussie. Un appel d'outil arrive dans un seul morceau, complet, indexé comme chez OpenAI : un argument JSON n'est exécutable qu'entier, et il n'y a donc rien à accumuler.",
    },
    responses: {
      titre: "Dialecte PinAI",
      sous: "Le dialecte natif. Il donne accès à ce que le format OpenAI ne sait pas exprimer : l'effort de réflexion, les connaissances d'équipe, et ce qui reste de votre réserve.",
      lignes: [
        { nom: "input", type: "chaîne ou tableau, requis", detail: "Une question, ou une conversation de messages { role, content } avec role valant user, assistant ou tool. Un message tool porte tool_call_id ; un message assistant peut porter tool_calls sans contenu. 400 000 caractères pour l'ensemble, consignes et outils compris, et 400 messages au plus." },
        { nom: "assistant_id", type: "chaîne", detail: "Le nom d'un assistant. Omis, celui de votre forfait répond. Nommé mais introuvable, la demande est refusée plutôt que servie par un autre." },
        { nom: "instructions", type: "chaîne", detail: "Vos consignes. Elles s'ajoutent à l'identité de l'assistant, et comptent dans les 400 000 caractères du contexte." },
        { nom: "organization_id", type: "chaîne", detail: "Joint les documents de cette équipe à la demande. Exige team_knowledge.read et votre appartenance à l'équipe." },
        { nom: "temperature", type: "nombre", detail: "Entre 0 et 2." },
        { nom: "max_output_tokens", type: "entier", detail: "Entre 64 et 8192." },
        { nom: "effort", type: "chaîne", detail: "auto, minimal, low, medium ou high. Sans valeur, celui de l'assistant." },
        { nom: "tools", type: "tableau", detail: "Vos fonctions, au même format que le dialecte OpenAI. 128 au plus." },
        { nom: "tool_choice", type: "chaîne ou objet", detail: "auto, none, required, ou { type: 'function', function: { name } }." },
        { nom: "parallel_tool_calls", type: "booléen", detail: "À false, le modèle n'appelle qu'un outil à la fois." },
        { nom: "stream", type: "booléen", detail: "À true, la réponse arrive en NDJSON : une ligne de JSON par événement." },
        { nom: "session_id", type: "chaîne", detail: "Votre propre identifiant de session, repris tel quel dans le premier événement du flux." },
      ],
      sources:
        "`sources` ne se remplit qu'avec `organization_id` : il nomme les documents d'équipe qui ont servi, et la page où ils ont été lus.",
      flux:
        "En flux, chaque ligne est un objet complet : `response.created`, puis des `response.output_text.delta`, puis `response.completed`. Une panne du fournisseur arrive comme une ligne `error` au milieu du flux, avec un statut HTTP déjà envoyé — vérifiez le type de chaque ligne plutôt que le seul code de réponse. La raison de fin se trouve dans `response.finish_reason` en flux, et dans `finish_reason` hors flux.",
      outils:
        "Avec `tools`, les appels décidés arrivent hors flux dans `tool_calls`, à côté de `output_text`, et en flux dans une ligne `response.tool_calls` puis dans `response.completed`. La raison de fin vaut alors `tool_calls`, et `output_text` peut être vide : le tour de parole est le vôtre.",
    },
    modeles: {
      titre: "Assistants",
      sous: "Le catalogue que votre accès peut appeler, et rien de plus : un assistant qui n'y figure pas sera refusé.",
      texte:
        "`id` est le nom à passer dans `model` ou `assistant_id`. Une liste vide signifie qu'aucun assistant n'est ouvert à votre type d'accès — pour une clé d'intégration, c'est le cas tant qu'aucun tarif n'est publié. Les tarifs figurent page Modèles.",
    },
    utilisation: {
      titre: "Utilisation",
      sous: "Ce qui reste, dans l'unité de la bourse qui paie vos appels.",
      lignes: [
        { nom: "remaining_percent", type: "nombre ou null", detail: "Le pourcentage restant du cycle, pour un accès payé par le forfait. null pour un forfait sans limite, et pour un accès payé aux crédits." },
        { nom: "credits_remaining_micros", type: "entier", detail: "Le solde en micro-euros, pour un accès payé aux crédits. 1 000 000 micro-euros valent 1 €." },
        { nom: "reset_at", type: "date ISO ou null", detail: "La fin du cycle en cours. null pour les crédits, qui ne se renouvellent pas." },
      ],
    },
    facturation: {
      titre: "Facturation",
      sous: "Deux bourses qui ne communiquent pas. Épuiser l'une ne coupe jamais l'autre.",
      colonnes: ["Accès", "Ce qui paie", "Ce qui se passe à l'épuisement"],
      lignes: [
        { nom: "Clé d'intégration", type: "Crédits prépayés", detail: "402 insufficient_credits. Rechargez page Crédits." },
        { nom: "Clé API dans PinCode", type: "Crédits prépayés", detail: "402 insufficient_credits. Rechargez page Crédits." },
        { nom: "Compte PinAI connecté dans PinCode", type: "Budget du forfait", detail: "402 quota_error jusqu'au prochain cycle." },
        { nom: "Intégration OAuth", type: "Crédits prépayés", detail: "402 insufficient_credits." },
      ],
      texte:
        "Les tarifs s'expriment en euros par million de jetons, hors taxes, et diffèrent à l'entrée et à la sortie. Ils figurent page Modèles. Le prix d'un appel se calcule sur les jetons réellement consommés, pas sur le plafond demandé.",
      encadreTitre: "Avant l'appel, pas après",
      encadre:
        "Avec une clé API, le solde doit couvrir le coût estimé de l'entrée et du plafond de réponse demandé. Avec le quota du forfait, le plafond de réponse est réduit si nécessaire pour tenir dans le budget restant. La demande est refusée si ce reste ne permet plus de la traiter.",
    },
    erreurs: {
      titre: "Erreurs",
      sous: "Toujours la même forme : un objet error avec un message lisible et un type stable.",
      colonnes: ["Statut", "Type", "Ce qu'il faut faire"],
      lignes: [
        { nom: "400", type: "invalid_request_error", detail: "La requête ne respecte pas le format. Le message nomme le champ en cause." },
        { nom: "401", type: "authentication_error", detail: "Clé absente, invalide ou révoquée." },
        { nom: "402", type: "quota_error · insufficient_credits", detail: "La réserve ne couvre pas la demande. Attendez le cycle suivant, ou rechargez." },
        { nom: "403", type: "permission_error · model_unavailable", detail: "L'autorisation manque à la clé, ou l'assistant n'est pas ouvert à ce type d'accès." },
        { nom: "404", type: "model_unavailable", detail: "L'assistant demandé n'existe pas, ou n'est pas dans votre catalogue." },
        { nom: "429", type: "rate_limit_error", detail: "Trop de requêtes. L'en-tête Retry-After dit combien de temps attendre." },
        { nom: "502", type: "provider_error", detail: "Panne passagère côté génération. Réessayez." },
      ],
    },
    limites: {
      titre: "Limites",
      sous: "Comptées par fenêtre glissante d'une minute, et cumulatives : la plus basse s'applique.",
      colonnes: ["Portée", "Génération", "Catalogue et utilisation"],
      lignes: [
        { nom: "Par clé", type: "30 / minute", detail: "30 / minute" },
        { nom: "Par compte", type: "60 / minute", detail: "—" },
        { nom: "Par adresse IP", type: "120 / minute", detail: "—" },
      ],
      texte:
        "Le délai de génération dépend du fournisseur et du client. PinCode impose un plafond de quinze minutes. Un flux interrompu par le client reste facturé pour ce qui a déjà été produit.",
    },
  },
  {
    metaTitre: "API documentation",
    metaDescription:
      "PinAI API reference: key authentication, OpenAI-compatible dialect, native dialect, assistant catalogue, billing and errors.",
    titre: "API documentation",
    sous: "One base URL, two dialects: Chat Completions for text exchanges from OpenAI-compatible clients, and the native dialect for options specific to PinAI.",
    sommaireAria: "Contents",
    sommaire: {
      demarrage: "Getting started",
      authentification: "Authentication",
      "chat-completions": "OpenAI dialect",
      responses: "PinAI dialect",
      modeles: "Assistants",
      utilisation: "Usage",
      facturation: "Billing",
      erreurs: "Errors",
      limites: "Limits",
    },
    colonnesChamps: ["Field", "Type", "Details"],
    demarrage: {
      titre: "Getting started",
      sous: "Everything starts from the same URL. You create a key under API keys; it's shown only once.",
      client:
        "In an OpenAI-compatible client (editor, extension, library), enter this URL as the *base URL* and your key as the *API key*. Choose the text Chat Completions mode.",
    },
    authentification: {
      titre: "Authentication",
      sous: "A Bearer header, on every route. There's no public key: a PinAI key is used from a server, never from a browser or a distributed mobile app.",
      texte:
        "A key carries the permissions you give it, and nothing more. Generation requires `ai.generate`; team knowledge also requires `team_knowledge.read`.",
      colonnes: ["Permission", "Grants access to", "Routes"],
      lignes: [
        { nom: "ai.generate", type: "Generation", detail: "Both dialects, the catalogue and usage." },
        { nom: "team_knowledge.read", type: "Knowledge", detail: "The organization_id field, which attaches a team's documents to the request." },
        { nom: "profile.read", type: "Profile", detail: "Reserved for OAuth integrations." },
        { nom: "team.read", type: "Teams", detail: "Reserved for OAuth integrations." },
      ],
      encadreTitre: "API key: prepaid credits. PinAI account: plan allowance",
      encadre:
        "All API keys are paid for from your prepaid credits, including keys meant for **PinCode**. The PinCode destination enables task tracking and doesn't change billing. To use your plan's allowance in PinCode, sign in to your PinAI account in the browser.",
    },
    chat: {
      titre: "OpenAI dialect",
      sous: "The route off-the-shelf clients know. It translates into PinAI generation and decides nothing else.",
      lignes: [
        { nom: "model", type: "string, required", detail: "The name of an assistant, for example bunny-1. The catalogue comes from GET /models." },
        { nom: "messages", type: "array, required", detail: "Roles user, assistant, system, developer and tool. content accepts a string or parts { type: 'text', text }. A tool message carries tool_call_id; an assistant message can carry tool_calls with no content. 400 messages at most; 400,000 characters in total, instructions and tools included." },
        { nom: "tools", type: "array", detail: "Your functions, in OpenAI format: { type: 'function', function: { name, description, parameters } }. 128 at most. PinAI runs nothing: it returns the calls the model chose, and you run them." },
        { nom: "tool_choice", type: "string or object", detail: "auto, none, required, or { type: 'function', function: { name } }. Passed to the model as is." },
        { nom: "parallel_tool_calls", type: "boolean", detail: "When false, the model calls only one tool at a time." },
        { nom: "temperature", type: "number", detail: "Between 0 and 2. If omitted, the assistant's own." },
        { nom: "max_tokens", type: "integer", detail: "Accepted alias of max_completion_tokens. Clamped to the 64–8192 range rather than rejected." },
        { nom: "max_completion_tokens", type: "integer", detail: "Cap on the response. Same range." },
        { nom: "stream", type: "boolean", detail: "false by default. When true, the response arrives as SSE events." },
      ],
      fonctionsTitre: "Supported features",
      fonctions:
        "This route produces text and tool calls. Images, the legacy `functions`, constrained JSON formats and requests for several responses are rejected with a `400 invalid_request_error` that names the field concerned.",
      outilsTitre: "The tools are yours",
      outils:
        "PinAI runs no tools and keeps no tool state: it passes your declarations to the model, then returns the calls it chose. It's up to you to run them and send each result back in a `tool` message carrying the call's `tool_call_id`. When the model calls a tool, `finish_reason` is `tool_calls` and `content` is `null`, even when the provider itself reported `stop`.",
      system:
        "`system` messages become instructions: they are added to the assistant's identity rather than replacing it. An assistant always knows its own name and who publishes it, whatever your instructions say.",
      usageTitre: "No usage field",
      usage:
        "The response carries no token count, and `model` returns the assistant's name, never the model that answered. Your usage is shown in the console, on the Usage page, where it's linked to your account.",
      flux:
        "When streaming, events follow the usual shape: a first chunk carrying the role, text chunks, a last one carrying `finish_reason`, then `[DONE]`. The finish reason is `length` if the output cap is reached, or `content_filter` if the provider filters the response. On an outage or an incomplete stream, an `error` event replaces the successful end. A tool call arrives in a single, complete chunk, indexed as with OpenAI: a JSON argument can only be run whole, so there's nothing to accumulate.",
    },
    responses: {
      titre: "PinAI dialect",
      sous: "The native dialect. It gives access to what the OpenAI format can't express: reasoning effort, team knowledge, and what's left of your allowance.",
      lignes: [
        { nom: "input", type: "string or array, required", detail: "A question, or a conversation of { role, content } messages where role is user, assistant or tool. A tool message carries tool_call_id; an assistant message can carry tool_calls with no content. 400,000 characters in total, instructions and tools included, and 400 messages at most." },
        { nom: "assistant_id", type: "string", detail: "The name of an assistant. If omitted, your plan's assistant answers. If named but not found, the request is rejected rather than served by another one." },
        { nom: "instructions", type: "string", detail: "Your instructions. They are added to the assistant's identity, and count towards the 400,000 characters of context." },
        { nom: "organization_id", type: "string", detail: "Attaches this team's documents to the request. Requires team_knowledge.read and membership of the team." },
        { nom: "temperature", type: "number", detail: "Between 0 and 2." },
        { nom: "max_output_tokens", type: "integer", detail: "Between 64 and 8192." },
        { nom: "effort", type: "string", detail: "auto, minimal, low, medium or high. If omitted, the assistant's own." },
        { nom: "tools", type: "array", detail: "Your functions, in the same format as the OpenAI dialect. 128 at most." },
        { nom: "tool_choice", type: "string or object", detail: "auto, none, required, or { type: 'function', function: { name } }." },
        { nom: "parallel_tool_calls", type: "boolean", detail: "When false, the model calls only one tool at a time." },
        { nom: "stream", type: "boolean", detail: "When true, the response arrives as NDJSON: one line of JSON per event." },
        { nom: "session_id", type: "string", detail: "Your own session identifier, echoed as is in the first event of the stream." },
      ],
      sources:
        "`sources` is only filled with `organization_id`: it names the team documents that were used, and the page they were read from.",
      flux:
        "When streaming, each line is a complete object: `response.created`, then `response.output_text.delta` lines, then `response.completed`. A provider outage arrives as an `error` line mid-stream, with an HTTP status already sent, so check the type of each line rather than the response code alone. The finish reason is in `response.finish_reason` when streaming, and in `finish_reason` otherwise.",
      outils:
        "With `tools`, the chosen calls arrive in `tool_calls` alongside `output_text` when not streaming, and when streaming in a `response.tool_calls` line then in `response.completed`. The finish reason is then `tool_calls`, and `output_text` can be empty: it's your turn.",
    },
    modeles: {
      titre: "Assistants",
      sous: "The catalogue your access can call, and nothing more: an assistant that isn't listed will be rejected.",
      texte:
        "`id` is the name to pass in `model` or `assistant_id`. An empty list means no assistant is open to your type of access. For an integration key, that's the case until a price is published. Prices are on the Models page.",
    },
    utilisation: {
      titre: "Usage",
      sous: "What's left, in the unit of the allowance that pays for your calls.",
      lignes: [
        { nom: "remaining_percent", type: "number or null", detail: "The percentage left in the cycle, for access paid by the plan. null for an unlimited plan, and for access paid with credits." },
        { nom: "credits_remaining_micros", type: "integer", detail: "The balance in micro-euros, for access paid with credits. 1,000,000 micro-euros make €1." },
        { nom: "reset_at", type: "ISO date or null", detail: "The end of the current cycle. null for credits, which don't renew." },
      ],
    },
    facturation: {
      titre: "Billing",
      sous: "Two separate allowances. Running out of one never cuts off the other.",
      colonnes: ["Access", "What pays", "What happens when it runs out"],
      lignes: [
        { nom: "Integration key", type: "Prepaid credits", detail: "402 insufficient_credits. Top up on the Credits page." },
        { nom: "API key in PinCode", type: "Prepaid credits", detail: "402 insufficient_credits. Top up on the Credits page." },
        { nom: "PinAI account signed in to PinCode", type: "Plan budget", detail: "402 quota_error until the next cycle." },
        { nom: "OAuth integration", type: "Prepaid credits", detail: "402 insufficient_credits." },
      ],
      texte:
        "Prices are in euros per million tokens, excluding tax, and differ for input and output. They're on the Models page. The price of a call is based on the tokens actually used, not on the requested cap.",
      encadreTitre: "Before the call, not after",
      encadre:
        "With an API key, the balance must cover the estimated cost of the input and of the requested response cap. With the plan allowance, the response cap is reduced if needed to fit the remaining budget. The request is rejected if what's left can no longer handle it.",
    },
    erreurs: {
      titre: "Errors",
      sous: "Always the same shape: an error object with a readable message and a stable type.",
      colonnes: ["Status", "Type", "What to do"],
      lignes: [
        { nom: "400", type: "invalid_request_error", detail: "The request doesn't match the format. The message names the field at fault." },
        { nom: "401", type: "authentication_error", detail: "Key missing, invalid or revoked." },
        { nom: "402", type: "quota_error · insufficient_credits", detail: "The allowance doesn't cover the request. Wait for the next cycle, or top up." },
        { nom: "403", type: "permission_error · model_unavailable", detail: "The key lacks the permission, or the assistant isn't open to this type of access." },
        { nom: "404", type: "model_unavailable", detail: "The requested assistant doesn't exist, or isn't in your catalogue." },
        { nom: "429", type: "rate_limit_error", detail: "Too many requests. The Retry-After header says how long to wait." },
        { nom: "502", type: "provider_error", detail: "Temporary generation outage. Try again." },
      ],
    },
    limites: {
      titre: "Limits",
      sous: "Counted over a rolling one-minute window, and cumulative: the lowest one applies.",
      colonnes: ["Scope", "Generation", "Catalogue and usage"],
      lignes: [
        { nom: "Per key", type: "30 / minute", detail: "30 / minute" },
        { nom: "Per account", type: "60 / minute", detail: "–" },
        { nom: "Per IP address", type: "120 / minute", detail: "–" },
      ],
      texte:
        "Generation time depends on the provider and the client. PinCode enforces a fifteen-minute cap. A stream interrupted by the client is still billed for what has already been produced.",
    },
  }
);
