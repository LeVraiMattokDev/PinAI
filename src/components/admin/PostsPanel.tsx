"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { ChampLignes } from "@/components/admin/champs";
import { ChampImage } from "@/components/admin/ContentPanel";
import { c, f, line } from "@/lib/theme";

export type AdminPost = {
  id: string;
  slug: string;
  tag: string;
  title: string;
  excerpt: string;
  author: string;
  lead: string | null;
  coverImage: string | null;
  coverSize: "compact" | "normal" | "wide" | null;
  body: { kind: "h" | "p" | "quote"; text: string }[];
  toc: string[];
  readingTime: string | null;
  featured: boolean;
  isPublic: boolean;
  /** Date ISO, ou null pour un brouillon. */
  publishedAt: string | null;
  publishedLabel: string;
};

type Draft = Omit<AdminPost, "id" | "publishedLabel">;

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  outline: "none",
  width: "100%",
  fontFamily: "inherit",
} as const;

const label = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.04em",
  color: c.muted,
} as const;

const BLOCK_LABELS: Record<Draft["body"][number]["kind"], string> = {
  h: "Titre",
  p: "Paragraphe",
  quote: "Citation",
};

const blank: Draft = {
  slug: "",
  tag: "Produit",
  title: "",
  excerpt: "",
  author: "PinAI",
  lead: "",
  coverImage: "",
  coverSize: "normal",
  body: [],
  toc: [],
  readingTime: "",
  featured: false,
  isPublic: true,
  publishedAt: null,
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}

function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={label}>{title}</span>
      {children}
    </div>
  );
}

function PostForm({
  draft,
  setDraft,
  onSubmit,
  onCancel,
  submitLabel,
  busy,
  documentation,
}: {
  draft: Draft;
  setDraft: (next: Draft) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitLabel: string;
  busy: boolean;
  documentation: boolean;
}) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft({ ...draft, [key]: value });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        padding: "22px 24px",
        background: c.card,
        border: `2px solid ${c.ink}`,
        borderRadius: 16,
      }}
    >
      <Field title="Titre">
        <input
          value={draft.title}
          onChange={(e) => {
            const title = e.target.value;
            setDraft({
              ...draft,
              title,
              slug: draft.slug || slugify(title),
            });
          }}
          style={field}
        />
      </Field>

      <div style={{ display: "grid", gridTemplateColumns: documentation ? "2fr 1fr" : "2fr 1fr 1fr", gap: 14 }}>
        <Field title="Slug (dans l'URL)">
          <input
            value={draft.slug}
            onChange={(e) => set("slug", slugify(e.target.value))}
            style={{ ...field, fontFamily: f.mono }}
          />
        </Field>
        <Field title={documentation ? "Catégorie" : "Rubrique"}>
          <input
            value={draft.tag}
            onChange={(e) => set("tag", e.target.value)}
            style={field}
          />
        </Field>
        {!documentation ? (
          <Field title="Auteur">
            <input
              value={draft.author}
              onChange={(e) => set("author", e.target.value)}
              style={field}
            />
          </Field>
        ) : null}
      </div>

      <Field title={documentation ? "Résumé — affiché dans la catégorie" : "Résumé — affiché sur la liste du blog"}>
        <textarea
          value={draft.excerpt}
          onChange={(e) => set("excerpt", e.target.value)}
          rows={3}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      <Field title="Chapô — le grand paragraphe sous le titre">
        <textarea
          value={draft.lead ?? ""}
          onChange={(e) => set("lead", e.target.value)}
          rows={3}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      {documentation ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 180px", gap: 14, alignItems: "end" }}>
          <Field title="Illustration du guide">
            <ChampImage
              value={draft.coverImage ?? ""}
              onChange={(value) => set("coverImage", typeof value === "string" ? value : "")}
            />
          </Field>
          <Field title="Taille d'affichage">
            <select value={draft.coverSize ?? "normal"} onChange={(event) => set("coverSize", event.target.value as Draft["coverSize"])} style={{ ...field, cursor: "pointer" }}>
              <option value="compact">Compacte</option>
              <option value="normal">Normale</option>
              <option value="wide">Large</option>
            </select>
          </Field>
        </div>
      ) : null}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span style={label}>Corps de l&apos;article</span>
        {draft.body.map((block, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              padding: "12px 14px",
              background: c.paper,
              border: `1.5px solid ${line(0.3)}`,
              borderRadius: 11,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <select
                value={block.kind}
                aria-label="Type de bloc"
                onChange={(e) =>
                  set(
                    "body",
                    draft.body.map((b, j) =>
                      j === i
                        ? { ...b, kind: e.target.value as typeof b.kind }
                        : b
                    )
                  )
                }
                style={{
                  ...field,
                  width: "auto",
                  padding: "4px 8px",
                  fontSize: 12.5,
                  cursor: "pointer",
                }}
              >
                {(Object.keys(BLOCK_LABELS) as (keyof typeof BLOCK_LABELS)[]).map(
                  (k) => (
                    <option key={k} value={k}>
                      {BLOCK_LABELS[k]}
                    </option>
                  )
                )}
              </select>
              <div style={{ flex: 1 }} />
              {i > 0 ? (
                <HButton
                  onClick={() => {
                    const next = [...draft.body];
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    set("body", next);
                  }}
                  aria-label="Monter"
                  style={{
                    padding: "2px 8px",
                    fontSize: 12,
                    background: "transparent",
                    border: `1.5px solid ${line(0.3)}`,
                    borderRadius: 7,
                    cursor: "pointer",
                    color: c.muted,
                  }}
                  hover={{ borderColor: c.ink, color: c.ink }}
                >
                  ↑
                </HButton>
              ) : null}
              {i < draft.body.length - 1 ? (
                <HButton
                  onClick={() => {
                    const next = [...draft.body];
                    [next[i], next[i + 1]] = [next[i + 1], next[i]];
                    set("body", next);
                  }}
                  aria-label="Descendre"
                  style={{
                    padding: "2px 8px",
                    fontSize: 12,
                    background: "transparent",
                    border: `1.5px solid ${line(0.3)}`,
                    borderRadius: 7,
                    cursor: "pointer",
                    color: c.muted,
                  }}
                  hover={{ borderColor: c.ink, color: c.ink }}
                >
                  ↓
                </HButton>
              ) : null}
              <HButton
                onClick={() =>
                  set(
                    "body",
                    draft.body.filter((_, j) => j !== i)
                  )
                }
                style={{
                  padding: "2px 9px",
                  fontSize: 12,
                  background: "transparent",
                  border: `1.5px solid ${line(0.3)}`,
                  borderRadius: 7,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
              >
                Retirer
              </HButton>
            </div>
            <textarea
              value={block.text}
              onChange={(e) =>
                set(
                  "body",
                  draft.body.map((b, j) =>
                    j === i ? { ...b, text: e.target.value } : b
                  )
                )
              }
              rows={block.kind === "h" ? 1 : 4}
              style={{
                ...field,
                background: c.card,
                lineHeight: 1.6,
                resize: "vertical",
              }}
            />
          </div>
        ))}
        <div style={{ display: "flex", gap: 8 }}>
          {(Object.keys(BLOCK_LABELS) as (keyof typeof BLOCK_LABELS)[]).map(
            (k) => (
              <HButton
                key={k}
                onClick={() => set("body", [...draft.body, { kind: k, text: "" }])}
                style={{
                  padding: "6px 12px",
                  fontSize: 13,
                  fontWeight: 600,
                  background: c.card,
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                + {BLOCK_LABELS[k]}
              </HButton>
            )
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <Field title="Sommaire — une entrée par ligne">
          <ChampLignes
            value={draft.toc}
            onChange={(lignes) => set("toc", lignes)}
            rows={4}
            style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
          />
        </Field>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Field title="Temps de lecture">
            <input
              value={draft.readingTime ?? ""}
              onChange={(e) => set("readingTime", e.target.value)}
              placeholder="6 min de lecture"
              style={field}
            />
          </Field>
          <Field title="Date de publication">
            <input
              type="date"
              value={draft.publishedAt ? draft.publishedAt.slice(0, 10) : ""}
              onChange={(e) =>
                set(
                  "publishedAt",
                  e.target.value
                    ? new Date(`${e.target.value}T09:00:00Z`).toISOString()
                    : null
                )
              }
              style={field}
            />
          </Field>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {(
          [
            ["featured", "À la une"],
            ["isPublic", "Publié"],
          ] as const
        ).filter(([key]) => !documentation || key !== "featured").map(([key, text]) => (
          <label
            key={key}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={draft[key]}
              onChange={(e) => set(key, e.target.checked)}
              style={{ width: 16, height: 16, accentColor: c.accent }}
            />
            {text}
          </label>
        ))}

        <div style={{ flex: 1 }} />

        <HButton
          onClick={onCancel}
          style={{
            padding: "9px 16px",
            background: "transparent",
            border: `1.5px solid ${line(0.4)}`,
            borderRadius: 10,
            fontSize: 14,
            cursor: "pointer",
            color: c.muted,
          }}
          hover={{ borderColor: c.ink, color: c.ink }}
        >
          Annuler
        </HButton>
        <HButton
          onClick={onSubmit}
          style={{
            padding: "9px 18px",
            background: c.accent,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 10,
            boxShadow: `3px 3px 0 ${c.ink}`,
            fontSize: 14,
            fontWeight: 600,
            cursor: busy ? "wait" : "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          {busy ? "Un instant…" : submitLabel}
        </HButton>
      </div>
    </div>
  );
}

export function PostsPanel({
  posts,
  onError,
  kind = "blog",
}: {
  posts: AdminPost[];
  onError: (message: string | null) => void;
  kind?: "blog" | "documentation";
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);
  const documentation = kind === "documentation";
  const query = documentation ? "?kind=documentation" : "";
  const endpoint = `/api/admin/posts${query}`;
  const itemEndpoint = (id: string) => `/api/admin/posts/${id}${query}`;
  const singular = documentation ? "guide" : "article";
  const plural = documentation ? "guides" : "articles";

  async function save(url: string, method: "POST" | "PATCH") {
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          lead: draft.lead?.trim() || null,
          coverImage: draft.coverImage?.trim() || null,
          readingTime: draft.readingTime?.trim() || null,
        }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `L'enregistrement a échoué (${res.status}).`);
        return;
      }
      setEditing(null);
      setCreating(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(post: AdminPost) {
    if (!window.confirm(`Supprimer « ${post.title} » ?`)) return;
    onError(null);
    const res = await fetch(itemEndpoint(post.id), { method: "DELETE" });
    if (!res.ok) {
      onError("La suppression a échoué.");
      return;
    }
    router.refresh();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ fontSize: 13.5, color: c.muted }}>
          {posts.length} {posts.length > 1 ? plural : singular}
        </span>
        <div style={{ flex: 1 }} />
        <HButton
          onClick={() => {
            setDraft({ ...blank, publishedAt: new Date().toISOString() });
            setCreating(true);
            setEditing(null);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 16px",
            background: c.accent,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 10,
            boxShadow: `3px 3px 0 ${c.ink}`,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
          Nouveau {singular}
        </HButton>
      </div>

      {creating ? (
        <PostForm
          draft={draft}
          setDraft={setDraft}
          onSubmit={() => save(endpoint, "POST")}
          onCancel={() => setCreating(false)}
          submitLabel={`Créer le ${singular}`}
          busy={busy}
          documentation={documentation}
        />
      ) : null}

      {posts.map((post) =>
        editing === post.id ? (
          <PostForm
            key={post.id}
            draft={draft}
            setDraft={setDraft}
            onSubmit={() => save(itemEndpoint(post.id), "PATCH")}
            onCancel={() => setEditing(null)}
            submitLabel="Enregistrer"
            busy={busy}
            documentation={documentation}
          />
        ) : (
          <div
            key={post.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              padding: "16px 20px",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 14,
              opacity: post.isPublic ? 1 : 0.6,
            }}
          >
            <div
              className="admin-colonne"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 3,
                flex: 1,
                minWidth: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <span
                  style={{ fontFamily: f.mono, fontSize: 11.5, color: c.accent }}
                >
                  {post.tag}
                </span>
                <span style={{ fontFamily: f.serif, fontSize: 19 }}>
                  {post.title || "Sans titre"}
                </span>
                {!documentation && post.featured ? (
                  <span
                    style={{
                      padding: "2px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: c.accent,
                      color: c.card,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                    }}
                  >
                    À la une
                  </span>
                ) : null}
                {!post.isPublic ? (
                  <span
                    style={{
                      padding: "2px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: c.clay,
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                    }}
                  >
                    Brouillon
                  </span>
                ) : null}
              </div>
              <span style={{ fontSize: 12.5, color: c.faint }}>
                {post.slug} · {post.publishedLabel} · {post.body.length} bloc
                {post.body.length > 1 ? "s" : ""}
              </span>
            </div>

            <div style={{ display: "flex", gap: 8, flex: "none" }}>
              <HButton
                onClick={() => {
                  setDraft({
                    slug: post.slug,
                    tag: post.tag,
                    title: post.title,
                    excerpt: post.excerpt,
                    author: post.author,
                    lead: post.lead ?? "",
                    coverImage: post.coverImage ?? "",
                    coverSize: post.coverSize ?? "normal",
                    body: post.body,
                    toc: post.toc,
                    readingTime: post.readingTime ?? "",
                    featured: post.featured,
                    isPublic: post.isPublic,
                    publishedAt: post.publishedAt,
                  });
                  setEditing(post.id);
                  setCreating(false);
                }}
                style={{
                  padding: "7px 14px",
                  fontSize: 13.5,
                  fontWeight: 600,
                  background: c.card,
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Modifier
              </HButton>
              <HButton
                onClick={() => remove(post)}
                style={{
                  padding: "7px 14px",
                  fontSize: 13.5,
                  background: "transparent",
                  border: `1.5px solid ${line(0.4)}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
              >
                Supprimer
              </HButton>
            </div>
          </div>
        )
      )}

      {posts.length === 0 && !creating ? (
        <p style={{ margin: 0, fontSize: 14, color: c.faint }}>
          {documentation
            ? "Aucun guide. Créez le premier article de documentation pour faire apparaître sa catégorie."
            : <>Aucun article. La page Blog restera vide tant qu&apos;il n&apos;y en a pas. <code style={{ fontFamily: f.mono }}>npm run db:seed</code> crée les articles d&apos;origine.</>}
        </p>
      ) : null}
    </div>
  );
}
