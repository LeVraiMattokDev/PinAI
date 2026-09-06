"use client";

import Link from "next/link";
import { useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f } from "@/lib/theme";

export type ArtifactCard = { id: string; title: string; kind: "markdown" | "code" | "html" | "text"; content: string; updatedAt: string };

export function ArtifactsView({ initial, scopeName, scopeId }: { initial: ArtifactCard[]; scopeName: string | null; scopeId: string | null }) {
  const [items, setItems] = useState(initial);
  const [active, setActive] = useState<ArtifactCard | null>(initial[0] ?? null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);

  async function save() {
    if (!active || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/artifacts/${active.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: active.title, kind: active.kind, content: active.content }) });
      if (!res.ok) throw new Error();
      setItems((all) => all.map((item) => item.id === active.id ? active : item));
    } finally { setSaving(false); }
  }
  async function create() {
    const res = await fetch("/api/artifacts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Nouvel artifact", kind: "markdown", content: "", ...(scopeId ? { projectId: scopeId } : {}) }) });
    const json = await res.json();
    if (!res.ok) return;
    const next: ArtifactCard = { ...json.artifact, updatedAt: new Date().toISOString() };
    setItems((all) => [next, ...all]); setActive(next);
  }
  async function remove() {
    if (!active || saving) return;
    if (!window.confirm(`Supprimer « ${active.title} » ?`)) return;
    const res = await fetch(`/api/artifacts/${active.id}`, { method: "DELETE" });
    if (!res.ok) return;
    setItems((all) => {
      const next = all.filter((item) => item.id !== active.id);
      setActive(next[0] ?? null);
      return next;
    });
  }
  async function share() {
    if (!active) return;
    const res = await fetch(`/api/artifacts/${active.id}/share`, { method: "POST" });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.url) await navigator.clipboard?.writeText(json.url);
  }
  return <main className="workspace-artifacts" style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "280px minmax(0,1fr)", background: c.paper, color: c.ink }}>
    <aside style={{ padding: 20, borderRight: `2px solid ${c.ink}`, background: c.sand }}><Link href="/chat" style={{ color: c.accent }}>← Chat</Link><h1 style={{ fontFamily: f.serif, fontSize: 30, fontWeight: 500 }}>Artifacts</h1>{scopeName ? <p style={{ color: c.muted, fontSize: 13 }}>Projet · {scopeName}</p> : null}<HButton onClick={() => void create()} style={{ width: "100%", padding: "9px", background: c.accent, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 9, cursor: "pointer" }}>+ Nouvel artifact</HButton><div style={{ display: "grid", gap: 8, marginTop: 18 }}>{items.map((item) => <HButton key={item.id} onClick={() => setActive(item)} style={{ textAlign: "left", padding: 10, background: active?.id === item.id ? c.blush : c.card, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}><strong>{item.title}</strong><small style={{ display: "block", color: c.faint }}>{item.kind}</small></HButton>)}</div></aside>
    <section style={{ padding: "32px min(5vw,64px)", display: "grid", gap: 16, alignContent: "start" }}>
      {active ? <>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input value={active.title} onChange={(e) => setActive({ ...active, title: e.target.value })} style={field} />
          <select value={active.kind} onChange={(e) => { setPreview(false); setActive({ ...active, kind: e.target.value as ArtifactCard["kind"] }); }} style={field}><option value="markdown">Markdown</option><option value="code">Code</option><option value="html">HTML</option><option value="text">Texte</option></select>
          <HButton onClick={() => void save()} style={{ padding: "8px 14px", background: c.accent, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>{saving ? "Enregistrement…" : "Enregistrer"}</HButton>
          <HButton onClick={() => void share()} style={{ padding: "8px 14px", background: c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>Partager</HButton>
          <HButton onClick={() => void remove()} style={{ padding: "8px 14px", background: "transparent", color: c.accent, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>Supprimer</HButton>
          {active.kind === "html" ? <HButton onClick={() => setPreview((open) => !open)} style={{ padding: "8px 14px", background: c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>{preview ? "Éditer" : "Prévisualiser"}</HButton> : null}
        </div>
        {preview && active.kind === "html" ? <iframe title="Prévisualisation de l'artifact" sandbox="" srcDoc={active.content} style={{ width: "100%", minHeight: "70vh", border: `2px solid ${c.ink}`, borderRadius: 12, background: "white" }} /> : <textarea value={active.content} onChange={(e) => setActive({ ...active, content: e.target.value })} style={{ minHeight: "70vh", width: "100%", padding: 16, fontFamily: active.kind === "code" ? f.mono : "inherit", fontSize: 15, lineHeight: 1.6, background: c.card, border: `2px solid ${c.ink}`, borderRadius: 12, resize: "vertical" }} />}
      </> : <p>Créez un premier artifact.</p>}
    </section>
  </main>;
}
const field = { padding: "8px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 8, background: c.card, color: c.ink, fontFamily: "inherit", fontSize: 14 } as const;
