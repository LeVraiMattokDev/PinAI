"use client";

import { useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_FIL } from "@/lib/textes/fil";
import { highlight } from "@/lib/highlight";
import { c, f, line } from "@/lib/theme";

/**
 * Rendu d'une réponse de PinAI. Le modèle répond en Markdown ; la mise en forme
 * reprend la typographie des maquettes, y compris le bloc de code avec sa barre
 * de titre et son bouton « Copier ».
 */

function CodeBlock({ language, source }: { language: string; source: string }) {
  const [copied, setCopied] = useState(false);
  const t = useTextes(T_FIL);

  const copy = () => {
    if (navigator.clipboard) void navigator.clipboard.writeText(source);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      style={{
        border: `1px solid ${c.edge}`,
        borderRadius: 12,
        overflow: "hidden",
        background: "#0E0E0D",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 12px",
          background: c.sand,
          borderBottom: `1px solid ${c.edge}`,
        }}
      >
        <span style={{ fontFamily: f.mono, fontSize: 11.5, color: c.faint }}>
          {language || "code"}
        </span>
        <HButton
          onClick={copy}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "4px 10px",
            fontSize: 11.5,
            fontWeight: 500,
            background: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 7,
            cursor: "pointer",
            color: c.ink,
          }}
          hover={{ background: c.blush }}
        >
          {copied ? t.copie : t.copier}
        </HButton>
      </div>
      <div
        style={{
          padding: "14px 16px",
          fontFamily: f.mono,
          fontSize: 13,
          lineHeight: 1.75,
          overflowX: "auto",
        }}
      >
        {highlight(source.replace(/\n$/, "")).map((tokens, li) => (
          <div key={li} style={{ whiteSpace: "pre" }}>
            {tokens.map((tok, ti) => (
              <span key={ti} style={{ color: tok.c }}>
                {tok.t}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const components: Components = {
  p: ({ children }) => (
    <p style={{ margin: 0, textWrap: "pretty" }}>{children}</p>
  ),
  h1: ({ children }) => (
    <h3 style={{ margin: 0, fontFamily: f.titre, fontWeight: 500, fontSize: 22 }}>
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h3 style={{ margin: 0, fontFamily: f.titre, fontWeight: 500, fontSize: 20 }}>
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 style={{ margin: 0, fontFamily: f.titre, fontWeight: 500, fontSize: 18 }}>
      {children}
    </h4>
  ),
  ul: ({ children }) => (
    <ul style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 4 }}>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 4 }}>
      {children}
    </ol>
  ),
  li: ({ children }) => <li style={{ textWrap: "pretty" }}>{children}</li>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      // Sans accent coloré, seul le soulignement distingue le lien du texte.
      style={{ color: c.ink, textDecoration: "underline", textDecorationColor: "rgba(236,235,232,0.45)", textUnderlineOffset: 3 }}
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote
      style={{
        margin: 0,
        padding: "10px 16px",
        borderLeft: `3px solid ${c.accent}`,
        background: c.sand,
        borderRadius: "0 8px 8px 0",
      }}
    >
      {children}
    </blockquote>
  ),
  hr: () => (
    <hr style={{ border: "none", borderTop: `1px solid ${line(0.2)}` }} />
  ),
  table: ({ children }) => (
    <div style={{ overflowX: "auto" }}>
      <table
        style={{
          borderCollapse: "collapse",
          fontSize: 14,
          border: `1px solid ${c.edge}`,
          borderRadius: 8,
        }}
      >
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th
      style={{
        textAlign: "left",
        padding: "8px 12px",
        background: c.blush,
        border: `1px solid ${line(0.3)}`,
        fontWeight: 600,
      }}
    >
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td style={{ padding: "8px 12px", border: `1px solid ${line(0.2)}` }}>
      {children}
    </td>
  ),
  code: ({ className, children, ...props }) => {
    const source = String(children);
    const match = /language-(\w+)/.exec(className ?? "");

    // react-markdown ne distingue pas le code en ligne du bloc : un bloc est
    // toujours enveloppé dans <pre>, et porte presque toujours une langue.
    const isBlock = match !== null || source.includes("\n");
    if (isBlock) {
      return <CodeBlock language={match?.[1] ?? ""} source={source} />;
    }
    return (
      <code
        {...props}
        style={{
          fontFamily: f.mono,
          fontSize: "0.92em",
          padding: "1px 5px",
          background: c.sand,
          border: `1px solid ${line(0.2)}`,
          borderRadius: 5,
        }}
      >
        {children}
      </code>
    );
  },
  // Le <pre> est remplacé par le rendu du bloc de code lui-même.
  pre: ({ children }) => <>{children}</>,
};

export function Answer({ text }: { text: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
