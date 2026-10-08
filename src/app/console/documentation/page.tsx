import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { c, f, line } from "@/lib/theme";
import { metaPage } from "@/lib/metadonnees";
import { textesServeur } from "@/lib/langue";
import { T_DOC_API } from "@/lib/textes/console-documentation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await textesServeur(T_DOC_API);
  return metaPage(t.metaTitre, t.metaDescription, "/console/documentation");
}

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

/** Les ancres restent les mêmes dans les deux langues : des liens externes y pointent. */
const SOMMAIRE = [
  "demarrage",
  "authentification",
  "chat-completions",
  "responses",
  "modeles",
  "utilisation",
  "facturation",
  "erreurs",
  "limites",
] as const;

/**
 * Le balisage minimal des textes de la zone : `code`, **gras**, *italique*.
 * Rien de plus : une documentation qui aurait besoin d'un vrai Markdown
 * aurait besoin d'une vraie page.
 */
function Riche({ texte }: { texte: string }) {
  return (
    <>
      {texte.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/).map((morceau, i) => {
        if (morceau.startsWith("`")) return <code key={i} style={mono}>{morceau.slice(1, -1)}</code>;
        if (morceau.startsWith("**")) return <strong key={i}>{morceau.slice(2, -2)}</strong>;
        if (morceau.startsWith("*") && morceau.length > 1) return <em key={i}>{morceau.slice(1, -1)}</em>;
        return morceau;
      })}
    </>
  );
}

const paragraphe = { margin: 0, textWrap: "pretty" } as const;

export default async function DocumentationApiPage() {
  const t = await textesServeur(T_DOC_API);
  return (
    <ConsoleShell
      active="documentation"
      titre={t.titre}
      sous={t.sous}
    >
      <nav aria-label={t.sommaireAria} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        {SOMMAIRE.map((ancre) => (
          <a
            key={ancre}
            href={`#${ancre}`}
            style={{ padding: "6px 11px", background: c.card, border: `1px solid ${line(0.3)}`, borderRadius: 99, fontSize: 14.5, color: c.ink, textDecoration: "none" }}
          >
            {t.sommaire[ancre]}
          </a>
        ))}
      </nav>

      <Section
        id="demarrage"
        titre={t.demarrage.titre}
        sous={t.demarrage.sous}
      >
        <Code>{`https://ai.pinstudio.ch/api/v1`}</Code>
        <p style={paragraphe}>
          <Riche texte={t.demarrage.client} />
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
        titre={t.authentification.titre}
        sous={t.authentification.sous}
      >
        <Code>{`Authorization: Bearer pinai_…`}</Code>
        <p style={paragraphe}>
          <Riche texte={t.authentification.texte} />
        </p>
        <Table
          colonnes={t.authentification.colonnes}
          lignes={t.authentification.lignes}
        />
        <Encadre titre={t.authentification.encadreTitre}>
          <Riche texte={t.authentification.encadre} />
        </Encadre>
      </Section>

      <Section
        id="chat-completions"
        titre={t.chat.titre}
        sous={t.chat.sous}
      >
        <Route methode="POST" chemin="/api/v1/chat/completions" />
        <Table
          colonnes={t.colonnesChamps}
          lignes={t.chat.lignes}
        />
        <Encadre titre={t.chat.fonctionsTitre}>
          <Riche texte={t.chat.fonctions} />
        </Encadre>
        <Encadre titre={t.chat.outilsTitre}>
          <Riche texte={t.chat.outils} />
        </Encadre>
        <p style={paragraphe}>
          <Riche texte={t.chat.system} />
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
        <Encadre titre={t.chat.usageTitre}>
          <Riche texte={t.chat.usage} />
        </Encadre>
        <p style={paragraphe}>
          <Riche texte={t.chat.flux} />
        </p>
        <Code>{`data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant"},"finish_reason":null}], …}
data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Bon"},"finish_reason":null}], …}
data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"jour."},"finish_reason":null}], …}
data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{},"finish_reason":"stop"}], …}
data: [DONE]`}</Code>
      </Section>

      <Section
        id="responses"
        titre={t.responses.titre}
        sous={t.responses.sous}
      >
        <Route methode="POST" chemin="/api/v1/responses" />
        <Table
          colonnes={t.colonnesChamps}
          lignes={t.responses.lignes}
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
        <p style={paragraphe}>
          <Riche texte={t.responses.sources} />
        </p>
        <p style={paragraphe}>
          <Riche texte={t.responses.flux} />
        </p>
        <p style={paragraphe}>
          <Riche texte={t.responses.outils} />
        </p>
      </Section>

      <Section
        id="modeles"
        titre={t.modeles.titre}
        sous={t.modeles.sous}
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
        <p style={paragraphe}>
          <Riche texte={t.modeles.texte} />
        </p>
      </Section>

      <Section
        id="utilisation"
        titre={t.utilisation.titre}
        sous={t.utilisation.sous}
      >
        <Route methode="GET" chemin="/api/v1/usage" />
        <Table
          colonnes={t.colonnesChamps}
          lignes={t.utilisation.lignes}
        />
      </Section>

      <Section
        id="facturation"
        titre={t.facturation.titre}
        sous={t.facturation.sous}
      >
        <Table
          colonnes={t.facturation.colonnes}
          lignes={t.facturation.lignes}
        />
        <p style={paragraphe}>
          <Riche texte={t.facturation.texte} />
        </p>
        <Encadre titre={t.facturation.encadreTitre}>
          <Riche texte={t.facturation.encadre} />
        </Encadre>
      </Section>

      <Section id="erreurs" titre={t.erreurs.titre} sous={t.erreurs.sous}>
        <Code>{`{ "error": { "message": "Crédits insuffisants pour cette demande.", "type": "insufficient_credits" } }`}</Code>
        <Table
          colonnes={t.erreurs.colonnes}
          lignes={t.erreurs.lignes}
        />
      </Section>

      <Section id="limites" titre={t.limites.titre} sous={t.limites.sous}>
        <Table
          colonnes={t.limites.colonnes}
          lignes={t.limites.lignes}
        />
        <p style={paragraphe}>
          <Riche texte={t.limites.texte} />
        </p>
      </Section>
    </ConsoleShell>
  );
}
