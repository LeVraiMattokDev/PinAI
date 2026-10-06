import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { c, f, line } from "@/lib/theme";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "Documentation de l'API",
  "Référence de l'API PinAI : authentification par clé, dialecte compatible OpenAI, dialecte natif, catalogue d'assistants, facturation et erreurs.",
  "/console/documentation",
);

/**
 * La référence de l'API.
 *
 * Seule page de la console qui ne demande pas de session : on évalue une API
 * avant d'ouvrir un compte, et une documentation derrière un mur de connexion
 * ne se lit jamais au bon moment.
 *
 * Elle vit dans le code et non dans le CMS — contrairement au reste de la
 * vitrine — parce qu'elle décrit des routes, des champs et des bornes. Un
 * texte modifiable sans déploiement décrirait tôt ou tard une version qui
 * n'est plus en ligne.
 */

const mono = { fontFamily: f.mono, fontSize: 14 };

function Section({ id, titre, sous, children }: { id: string; titre: string; sous?: string; children: ReactNode }) {
  return (
    <section id={id} style={{ marginTop: 44, scrollMarginTop: 24 }}>
      <h2 style={{ margin: 0, fontFamily: f.titre, fontSize: 32, fontWeight: 500 }}>{titre}</h2>
      {sous ? <p style={{ margin: "8px 0 0", color: c.muted, maxWidth: "68ch", textWrap: "pretty" }}>{sous}</p> : null}
      <div style={{ marginTop: 18, display: "grid", gap: 16 }}>{children}</div>
    </section>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre
      style={{
        margin: 0,
        padding: "16px 18px",
        overflowX: "auto",
        background: c.ink,
        color: c.card,
        borderRadius: 11,
        ...mono,
        lineHeight: 1.62,
      }}
    >
      <code>{children}</code>
    </pre>
  );
}

function Route({ methode, chemin }: { methode: string; chemin: string }) {
  return (
    <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <span style={{ padding: "3px 9px", background: c.ink, color: c.card, borderRadius: 6, ...mono, fontSize: 13 }}>{methode}</span>
      <span style={{ ...mono, fontSize: 15.5 }}>{chemin}</span>
    </p>
  );
}

type Ligne = { nom: string; type: string; detail: string };

function Table({ colonnes, lignes }: { colonnes: [string, string, string]; lignes: Ligne[] }) {
  return (
    <div style={{ overflowX: "auto", border: `1px solid ${line(0.3)}`, borderRadius: 11 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 15 }}>
        <thead>
          <tr style={{ background: c.sand }}>
            {colonnes.map((colonne) => (
              <th
                key={colonne}
                scope="col"
                style={{ padding: "11px 14px", textAlign: "left", fontFamily: f.mono, fontSize: 11.5, letterSpacing: "0.07em", textTransform: "uppercase", color: c.faint }}
              >
                {colonne}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.nom} style={{ borderTop: `1px solid ${line(0.2)}` }}>
              <td style={{ padding: "11px 14px", ...mono, whiteSpace: "nowrap" }}>{ligne.nom}</td>
              <td style={{ padding: "11px 14px", color: c.muted, whiteSpace: "nowrap", fontSize: 14 }}>{ligne.type}</td>
              <td style={{ padding: "11px 14px", textWrap: "pretty" }}>{ligne.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Encadre({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <aside style={{ padding: "16px 18px", background: c.sand, border: `1px solid ${line(0.25)}`, borderRadius: 11 }}>
      <strong style={{ display: "block", marginBottom: 5 }}>{titre}</strong>
      <div style={{ color: c.muted, textWrap: "pretty" }}>{children}</div>
    </aside>
  );
}

const SOMMAIRE = [
  ["demarrage", "Démarrage"],
  ["authentification", "Authentification"],
  ["chat-completions", "Dialecte OpenAI"],
  ["responses", "Dialecte PinAI"],
  ["modeles", "Assistants"],
  ["utilisation", "Utilisation"],
  ["facturation", "Facturation"],
  ["erreurs", "Erreurs"],
  ["limites", "Limites"],
] as const;

export default function DocumentationApiPage() {
  return (
    <ConsoleShell
      active="documentation"
      titre="Documentation de l'API"
      sous="Une seule adresse de base, deux dialectes : Chat Completions pour les échanges textuels des clients compatibles OpenAI, et le dialecte natif pour les options propres à PinAI."
    >
      <nav aria-label="Sommaire" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        {SOMMAIRE.map(([ancre, libelle]) => (
          <a
            key={ancre}
            href={`#${ancre}`}
            style={{ padding: "6px 11px", background: c.card, border: `1px solid ${line(0.3)}`, borderRadius: 99, fontSize: 14.5, color: c.ink, textDecoration: "none" }}
          >
            {libelle}
          </a>
        ))}
      </nav>

      <Section
        id="demarrage"
        titre="Démarrage"
        sous="Tout part de la même adresse. Une clé se crée dans Clés API ; elle ne s'affiche qu'une fois."
      >
        <Code>{`https://ai.pinstudio.ch/api/v1`}</Code>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          Dans un client compatible OpenAI — éditeur, extension, bibliothèque —, renseignez cette adresse comme
          <em> base URL</em> et votre clé comme <em>API key</em>. Sélectionnez le mode Chat Completions textuel.
        </p>
        <Code>{`curl https://ai.pinstudio.ch/api/v1/chat/completions \\
  -H "Authorization: Bearer pinai_votre_cle" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "bunny-1",
    "messages": [{ "role": "user", "content": "Bonjour." }]
  }'`}</Code>
        <Code>{`import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://ai.pinstudio.ch/api/v1",
  apiKey: process.env.PINAI_API_KEY,
});

const reponse = await client.chat.completions.create({
  model: "bunny-1",
  messages: [{ role: "user", content: "Bonjour." }],
});

console.log(reponse.choices[0].message.content);`}</Code>
      </Section>

      <Section
        id="authentification"
        titre="Authentification"
        sous="Un en-tête Bearer, sur toutes les routes. Il n'y a pas de clé publique : une clé PinAI s'utilise depuis un serveur, jamais depuis un navigateur ni une application mobile distribuée."
      >
        <Code>{`Authorization: Bearer pinai_…`}</Code>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          Une clé porte les autorisations que vous lui donnez, et rien de plus. La génération exige
          <code style={mono}> ai.generate</code> ; les connaissances d&apos;équipe exigent en plus
          <code style={mono}> team_knowledge.read</code>.
        </p>
        <Table
          colonnes={["Autorisation", "Donne accès à", "Routes"]}
          lignes={[
            { nom: "ai.generate", type: "Génération", detail: "Les deux dialectes, le catalogue et l'utilisation." },
            { nom: "team_knowledge.read", type: "Connaissances", detail: "Le champ organization_id, qui joint les documents d'une équipe à la demande." },
            { nom: "profile.read", type: "Profil", detail: "Réservée aux intégrations OAuth." },
            { nom: "team.read", type: "Équipes", detail: "Réservée aux intégrations OAuth." },
          ]}
        />
        <Encadre titre="Clé API : crédits prépayés ; compte PinAI : quota du forfait">
          Toutes les clés API se paient sur vos crédits prépayés, y compris celles destinées à <strong>PinCode</strong>.
          {" "}La destination PinCode permet le suivi de ses tâches et ne change pas la facturation.
          Pour utiliser le quota de votre forfait dans PinCode, connectez votre compte PinAI dans le navigateur.
        </Encadre>
      </Section>

      <Section
        id="chat-completions"
        titre="Dialecte OpenAI"
        sous="La route que connaissent les clients du commerce. Elle traduit vers la génération PinAI, sans rien décider d'autre."
      >
        <Route methode="POST" chemin="/api/v1/chat/completions" />
        <Table
          colonnes={["Champ", "Type", "Détail"]}
          lignes={[
            { nom: "model", type: "chaîne, requis", detail: "Le nom d'un assistant, par exemple bunny-1. Le catalogue est donné par GET /models." },
            { nom: "messages", type: "tableau, requis", detail: "Rôles user, assistant, system, developer et tool. content accepte une chaîne ou des morceaux { type: 'text', text }. Un message tool porte tool_call_id ; un message assistant peut porter tool_calls sans contenu. 400 messages au plus ; 400 000 caractères pour l'ensemble, consignes et outils compris." },
            { nom: "tools", type: "tableau", detail: "Vos fonctions, au format OpenAI : { type: 'function', function: { name, description, parameters } }. 128 au plus. PinAI n'exécute rien : il rend les appels décidés, vous les exécutez." },
            { nom: "tool_choice", type: "chaîne ou objet", detail: "auto, none, required, ou { type: 'function', function: { name } }. Transmis au modèle tel quel." },
            { nom: "parallel_tool_calls", type: "booléen", detail: "À false, le modèle n'appelle qu'un outil à la fois." },
            { nom: "temperature", type: "nombre", detail: "Entre 0 et 2. Sans valeur, celle de l'assistant." },
            { nom: "max_tokens", type: "entier", detail: "Alias accepté de max_completion_tokens. Ramené dans l'intervalle 64–8192 plutôt que refusé." },
            { nom: "max_completion_tokens", type: "entier", detail: "Plafond de la réponse. Même intervalle." },
            { nom: "stream", type: "booléen", detail: "false par défaut. À true, la réponse arrive en événements SSE." },
          ]}
        />
        <Encadre titre="Fonctions prises en charge">
          Cette route produit du texte et des appels d&apos;outils. Les images, l&apos;ancien
          {" "}<code style={mono}>functions</code>, les formats JSON contraints et les demandes de plusieurs réponses
          sont refusés avec une erreur <code style={mono}>400 invalid_request_error</code> qui indique le champ
          concerné.
        </Encadre>
        <Encadre titre="Les outils sont les vôtres">
          PinAI n&apos;exécute aucun outil et n&apos;en garde aucun état : il transmet vos déclarations au modèle,
          puis vous rend les appels qu&apos;il a décidés. À vous de les exécuter et de renvoyer chaque résultat dans
          un message <code style={mono}>tool</code> portant le <code style={mono}>tool_call_id</code> de l&apos;appel.
          Quand le modèle appelle un outil, <code style={mono}>finish_reason</code> vaut
          {" "}<code style={mono}>tool_calls</code> et <code style={mono}>content</code> vaut
          {" "}<code style={mono}>null</code> — y compris lorsque le fournisseur, lui, avait annoncé
          {" "}<code style={mono}>stop</code>.
        </Encadre>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          Les messages <code style={mono}>system</code> deviennent des consignes : elles se greffent sur l&apos;identité
          de l&apos;assistant au lieu de la remplacer. Un assistant sait toujours comment il s&apos;appelle et qui
          l&apos;édite, quelles que soient vos consignes.
        </p>
        <Code>{`{
  "id": "chatcmpl-…",
  "object": "chat.completion",
  "created": 1789000000,
  "model": "bunny-1",
  "choices": [
    {
      "index": 0,
      "message": { "role": "assistant", "content": "Bonjour." },
      "finish_reason": "stop"
    }
  ]
}`}</Code>
        <Code>{`{
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": null,
        "tool_calls": [
          {
            "id": "call_…",
            "type": "function",
            "function": { "name": "lire_fichier", "arguments": "{\\"chemin\\":\\"src/index.ts\\"}" }
          }
        ]
      },
      "finish_reason": "tool_calls"
    }
  ]
}`}</Code>
        <Encadre titre="Pas de champ usage">
          La réponse ne porte aucun décompte de jetons, et <code style={mono}>model</code> renvoie le nom de
          l&apos;assistant, jamais le modèle qui a répondu. Votre consommation se lit dans la console, page
          Utilisation, où elle est rattachée à votre compte.
        </Encadre>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          En flux, les événements suivent la forme habituelle : un premier morceau portant le rôle, des morceaux de
          texte, un dernier portant <code style={mono}>finish_reason</code>, puis <code style={mono}>[DONE]</code>.
          La raison de fin vaut <code style={mono}>length</code> si le plafond de sortie est atteint,
          ou <code style={mono}>content_filter</code> si le fournisseur filtre la réponse.
          En cas de panne ou de flux incomplet, un événement <code style={mono}>error</code> remplace la fin réussie.
          Un appel d&apos;outil arrive dans un seul morceau, complet, indexé comme chez OpenAI : un argument JSON
          n&apos;est exécutable qu&apos;entier, et il n&apos;y a donc rien à accumuler.
        </p>
        <Code>{`data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant"},"finish_reason":null}], …}
data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Bon"},"finish_reason":null}], …}
data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"jour."},"finish_reason":null}], …}
data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{},"finish_reason":"stop"}], …}
data: [DONE]`}</Code>
      </Section>

      <Section
        id="responses"
        titre="Dialecte PinAI"
        sous="Le dialecte natif. Il donne accès à ce que le format OpenAI ne sait pas exprimer : l'effort de réflexion, les connaissances d'équipe, et ce qui reste de votre réserve."
      >
        <Route methode="POST" chemin="/api/v1/responses" />
        <Table
          colonnes={["Champ", "Type", "Détail"]}
          lignes={[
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
          ]}
        />
        <Code>{`{
  "id": "resp_…",
  "object": "response",
  "output": [
    {
      "type": "message",
      "role": "assistant",
      "content": [{ "type": "output_text", "text": "Bonjour." }]
    }
  ],
  "output_text": "Bonjour.",
  "finish_reason": "stop",
  "sources": [],
  "usage": { "remaining_percent": null, "credits_remaining_micros": 9998650 }
}`}</Code>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          <code style={mono}>sources</code> ne se remplit qu&apos;avec <code style={mono}>organization_id</code> : il
          nomme les documents d&apos;équipe qui ont servi, et la page où ils ont été lus.
        </p>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          En flux, chaque ligne est un objet complet : <code style={mono}>response.created</code>, puis des
          {" "}<code style={mono}>response.output_text.delta</code>, puis <code style={mono}>response.completed</code>.
          Une panne du fournisseur arrive comme une ligne <code style={mono}>error</code> au milieu du flux, avec un
          statut HTTP déjà envoyé — vérifiez le type de chaque ligne plutôt que le seul code de réponse.
          La raison de fin se trouve dans <code style={mono}>response.finish_reason</code> en flux,
          et dans <code style={mono}>finish_reason</code> hors flux.
        </p>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          Avec <code style={mono}>tools</code>, les appels décidés arrivent hors flux dans
          {" "}<code style={mono}>tool_calls</code>, à côté de <code style={mono}>output_text</code>, et en flux dans une
          ligne <code style={mono}>response.tool_calls</code> puis dans
          {" "}<code style={mono}>response.completed</code>. La raison de fin vaut alors
          {" "}<code style={mono}>tool_calls</code>, et <code style={mono}>output_text</code> peut être vide : le tour
          de parole est le vôtre.
        </p>
      </Section>

      <Section
        id="modeles"
        titre="Assistants"
        sous="Le catalogue que votre accès peut appeler, et rien de plus : un assistant qui n'y figure pas sera refusé."
      >
        <Route methode="GET" chemin="/api/v1/models" />
        <Code>{`{
  "object": "list",
  "default_id": "bunny-1",
  "data": [
    {
      "id": "bunny-1",
      "object": "model",
      "name": "Bunny 1",
      "description": "Léger et économe.",
      "available": true
    }
  ]
}`}</Code>
        <p style={{ margin: 0, textWrap: "pretty" }}>
          <code style={mono}>id</code> est le nom à passer dans <code style={mono}>model</code> ou
          {" "}<code style={mono}>assistant_id</code>. Une liste vide signifie qu&apos;aucun assistant n&apos;est ouvert
          à votre type d&apos;accès — pour une clé d&apos;intégration, c&apos;est le cas tant qu&apos;aucun tarif
          n&apos;est publié. Les tarifs figurent page Modèles.
        </p>
      </Section>

      <Section
        id="utilisation"
        titre="Utilisation"
        sous="Ce qui reste, dans l'unité de la bourse qui paie vos appels."
      >
        <Route methode="GET" chemin="/api/v1/usage" />
        <Table
          colonnes={["Champ", "Type", "Détail"]}
          lignes={[
            { nom: "remaining_percent", type: "nombre ou null", detail: "Le pourcentage restant du cycle, pour un accès payé par le forfait. null pour un forfait sans limite, et pour un accès payé aux crédits." },
            { nom: "credits_remaining_micros", type: "entier", detail: "Le solde en micro-euros, pour un accès payé aux crédits. 1 000 000 micro-euros valent 1 €." },
            { nom: "reset_at", type: "date ISO ou null", detail: "La fin du cycle en cours. null pour les crédits, qui ne se renouvellent pas." },
          ]}
        />
      </Section>

      <Section
        id="facturation"
        titre="Facturation"
        sous="Deux bourses qui ne communiquent pas. Épuiser l'une ne coupe jamais l'autre."
      >
        <Table
          colonnes={["Accès", "Ce qui paie", "Ce qui se passe à l'épuisement"]}
          lignes={[
            { nom: "Clé d'intégration", type: "Crédits prépayés", detail: "402 insufficient_credits. Rechargez page Crédits." },
            { nom: "Clé API dans PinCode", type: "Crédits prépayés", detail: "402 insufficient_credits. Rechargez page Crédits." },
            { nom: "Compte PinAI connecté dans PinCode", type: "Budget du forfait", detail: "402 quota_error jusqu'au prochain cycle." },
            { nom: "Intégration OAuth", type: "Crédits prépayés", detail: "402 insufficient_credits." },
          ]}
        />
        <p style={{ margin: 0, textWrap: "pretty" }}>
          Les tarifs s&apos;expriment en euros par million de jetons, hors taxes, et diffèrent à l&apos;entrée et à la
          sortie. Ils figurent page Modèles. Le prix d&apos;un appel se calcule sur les jetons réellement consommés, pas
          sur le plafond demandé.
        </p>
        <Encadre titre="Avant l'appel, pas après">
          Avec une clé API, le solde doit couvrir le coût estimé de l&apos;entrée et du plafond de réponse demandé.
          Avec le quota du forfait, le plafond de réponse est réduit si nécessaire pour tenir dans le budget restant.
          La demande est refusée si ce reste ne permet plus de la traiter.
        </Encadre>
      </Section>

      <Section id="erreurs" titre="Erreurs" sous="Toujours la même forme : un objet error avec un message lisible et un type stable.">
        <Code>{`{ "error": { "message": "Crédits insuffisants pour cette demande.", "type": "insufficient_credits" } }`}</Code>
        <Table
          colonnes={["Statut", "Type", "Ce qu'il faut faire"]}
          lignes={[
            { nom: "400", type: "invalid_request_error", detail: "La requête ne respecte pas le format. Le message nomme le champ en cause." },
            { nom: "401", type: "authentication_error", detail: "Clé absente, invalide ou révoquée." },
            { nom: "402", type: "quota_error · insufficient_credits", detail: "La réserve ne couvre pas la demande. Attendez le cycle suivant, ou rechargez." },
            { nom: "403", type: "permission_error · model_unavailable", detail: "L'autorisation manque à la clé, ou l'assistant n'est pas ouvert à ce type d'accès." },
            { nom: "404", type: "model_unavailable", detail: "L'assistant demandé n'existe pas, ou n'est pas dans votre catalogue." },
            { nom: "429", type: "rate_limit_error", detail: "Trop de requêtes. L'en-tête Retry-After dit combien de temps attendre." },
            { nom: "502", type: "provider_error", detail: "Panne passagère côté génération. Réessayez." },
          ]}
        />
      </Section>

      <Section id="limites" titre="Limites" sous="Comptées par fenêtre glissante d'une minute, et cumulatives : la plus basse s'applique.">
        <Table
          colonnes={["Portée", "Génération", "Catalogue et utilisation"]}
          lignes={[
            { nom: "Par clé", type: "30 / minute", detail: "30 / minute" },
            { nom: "Par compte", type: "60 / minute", detail: "—" },
            { nom: "Par adresse IP", type: "120 / minute", detail: "—" },
          ]}
        />
        <p style={{ margin: 0, textWrap: "pretty" }}>
          Le délai de génération dépend du fournisseur et du client. PinCode impose un plafond de quinze minutes.
          Un flux interrompu par le client reste
          facturé pour ce qui a déjà été produit.
        </p>
      </Section>
    </ConsoleShell>
  );
}
