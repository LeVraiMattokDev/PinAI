"use client";

import { useEffect, useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

type ConversationRow = {
  id: string;
  title: string;
  updatedAt: string;
  user: { name: string | null; email: string };
  assistant: string | null;
  messageCount: number;
  preview: string;
};

type ConversationDetail = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  user: { name: string | null; email: string };
  assistant: string | null;
  messages: {
    id: string;
    role: "USER" | "ASSISTANT";
    content: string;
    createdAt: string;
    assistant: string | null;
    imageCount: number;
    documents: string[];
  }[];
};

const date = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  background: c.card,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  outline: "none",
} as const;

/**
 * Lecture des échanges depuis la console.
 *
 * Un fil n'est chargé qu'après un clic. Cela évite de pousser le contenu des
 * messages de nombreux utilisateurs dans la première réponse administrative.
 */
export function ConversationsPanel({ onError }: { onError: (message: string | null) => void }) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<ConversationRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page) });
        if (query.trim()) params.set("q", query.trim());
        const response = await fetch(`/api/admin/conversations?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Impossible de charger les conversations.");
        const payload = await response.json();
        setRows(payload.conversations ?? []);
        setTotal(payload.total ?? 0);
      } catch (error) {
        if (!controller.signal.aborted) onError(error instanceof Error ? error.message : "Impossible de charger les conversations.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [page, query, onError]);

  async function openConversation(id: string) {
    setSelected(id);
    setDetail(null);
    setLoadingDetail(true);
    onError(null);
    try {
      const response = await fetch(`/api/admin/conversations/${id}`);
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error ?? "Impossible de charger ce fil.");
      setDetail(payload);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Impossible de charger ce fil.");
      setSelected(null);
    } finally {
      setLoadingDetail(false);
    }
  }

  const pages = Math.max(1, Math.ceil(total / 40));

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 0.85fr) minmax(0, 1.5fr)", gap: 18, alignItems: "start" }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="admin-conversation-search" style={{ fontSize: 13, color: c.muted }}>Rechercher par titre, nom ou adresse</label>
          <input
            id="admin-conversation-search"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            placeholder="Rechercher une conversation…"
            style={inputStyle}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontFamily: f.mono, fontSize: 12, color: c.faint }}>
          <span>{loading ? "Chargement…" : `${total} conversation${total > 1 ? "s" : ""}`}</span>
          <span>page {page} / {pages}</span>
        </div>
        <div style={{ background: c.card, border: `2px solid ${c.ink}`, borderRadius: 14, overflow: "hidden" }}>
          {rows.length === 0 && !loading ? <p style={{ margin: 0, padding: 18, color: c.faint, fontSize: 14 }}>Aucune conversation ne correspond.</p> : null}
          {rows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => void openConversation(row.id)}
              aria-pressed={selected === row.id}
              style={{ display: "flex", width: "100%", flexDirection: "column", gap: 4, textAlign: "left", padding: "13px 14px", border: "none", borderBottom: `1.5px solid ${line(0.14)}`, background: selected === row.id ? c.blush : "transparent", color: c.ink, cursor: "pointer" }}
            >
              <span style={{ fontWeight: 600, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.title}</span>
              <span style={{ fontSize: 12.5, color: c.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.user.name ?? row.user.email} · {row.messageCount} messages</span>
              <span style={{ fontSize: 12, color: c.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.preview || "Aucun message"}</span>
            </button>
          ))}
        </div>
        {pages > 1 ? (
          <div style={{ display: "flex", gap: 8 }}>
            <HButton onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page === 1} style={{ padding: "6px 11px", background: c.card, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: page === 1 ? "not-allowed" : "pointer", opacity: page === 1 ? 0.45 : 1 }} hover={{ background: c.blush }}>Précédent</HButton>
            <HButton onClick={() => setPage((value) => Math.min(pages, value + 1))} disabled={page === pages} style={{ padding: "6px 11px", background: c.card, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: page === pages ? "not-allowed" : "pointer", opacity: page === pages ? 0.45 : 1 }} hover={{ background: c.blush }}>Suivant</HButton>
          </div>
        ) : null}
      </section>

      <section style={{ minWidth: 0, minHeight: 430, padding: "20px", background: c.card, border: `2px solid ${c.ink}`, borderRadius: 16 }}>
        {!detail && !loadingDetail ? (
          <div style={{ display: "flex", height: "100%", minHeight: 360, alignItems: "center", justifyContent: "center", textAlign: "center", color: c.faint, fontSize: 14 }}>
            Sélectionnez une conversation pour la consulter.
          </div>
        ) : null}
        {loadingDetail ? <p style={{ color: c.faint }}>Chargement de la conversation…</p> : null}
        {detail ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <header style={{ display: "flex", flexDirection: "column", gap: 4, paddingBottom: 15, borderBottom: `1.5px solid ${line(0.2)}` }}>
              <h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 27, lineHeight: 1.18 }}>{detail.title}</h2>
              <span style={{ fontSize: 13, color: c.muted }}>{detail.user.name ?? detail.user.email} · {detail.user.email}</span>
              <span style={{ fontSize: 12, color: c.faint, fontFamily: f.mono }}>{detail.assistant ? `Assistant : ${detail.assistant} · ` : ""}mise à jour le {date.format(new Date(detail.updatedAt))}</span>
            </header>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {detail.messages.map((message) => (
                <article key={message.id} style={{ alignSelf: message.role === "USER" ? "flex-end" : "stretch", width: message.role === "USER" ? "min(86%, 700px)" : "100%", padding: "13px 15px", background: message.role === "USER" ? c.blush : c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 7, fontSize: 11.5, color: c.faint, fontFamily: f.mono }}>
                    <span>{message.role === "USER" ? "Utilisateur" : message.assistant ?? "PinAI"}</span>
                    <span>{date.format(new Date(message.createdAt))}</span>
                  </div>
                  <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 14.5 }}>{message.content}</p>
                  {message.imageCount || message.documents.length ? <span style={{ display: "block", marginTop: 9, fontSize: 12, color: c.muted }}>{message.imageCount ? `${message.imageCount} image${message.imageCount > 1 ? "s" : ""}` : ""}{message.imageCount && message.documents.length ? " · " : ""}{message.documents.join(", ")}</span> : null}
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
