"use client";

import Link from "next/link";
import { useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f } from "@/lib/theme";

export type ProjectCard = {
  id: string;
  name: string;
  instructions: string;
  color: string | null;
  conversations: number;
  files: number;
  artifacts: number;
};

export function ProjectsView({ initial }: { initial: ProjectCard[] }) {
  const [projects, setProjects] = useState(initial);
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function create() {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, instructions }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Projet impossible à créer.");
      setProjects((all) => [
        {
          ...json.project,
          conversations: 0,
          files: 0,
          artifacts: 0,
        },
        ...all,
      ]);
      setName("");
      setInstructions("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Projet impossible à créer.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="workspace-projects" style={{ maxWidth: 980, margin: "0 auto", padding: "48px 24px" }}>
      <Link href="/chat" style={{ color: c.accent, fontSize: 14 }}>← Retour au chat</Link>
      <header style={{ margin: "18px 0 30px" }}>
        <h1 style={{ margin: 0, fontFamily: f.serif, fontSize: 40, fontWeight: 500 }}>Projets</h1>
        <p style={{ maxWidth: 620, color: c.muted, textWrap: "pretty" }}>
          Regroupez vos conversations, vos fichiers de référence et vos consignes dans un même espace de travail.
        </p>
      </header>
      <section style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 1.4fr", gap: 22 }}>
        <div style={{ padding: 20, border: `2px solid ${c.ink}`, borderRadius: 16, background: c.card }}>
          <h2 style={{ margin: "0 0 14px", fontFamily: f.serif, fontWeight: 500 }}>Nouveau projet</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Par exemple : Site PinAI" style={field} />
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Consignes propres à ce projet (facultatif)" rows={6} style={{ ...field, marginTop: 10, resize: "vertical" }} />
          {error ? <p style={{ color: c.red, fontSize: 13 }}>{error}</p> : null}
          <HButton onClick={() => void create()} disabled={!name.trim() || saving} style={{ marginTop: 12, padding: "9px 14px", background: c.accent, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 9, cursor: saving ? "wait" : "pointer", fontWeight: 600 }}>
            {saving ? "Création…" : "Créer le projet"}
          </HButton>
        </div>
        <div style={{ display: "grid", gap: 12 }}>
          {projects.map((project) => (
            <article key={project.id} style={{ padding: "17px 18px", border: `2px solid ${c.ink}`, borderRadius: 14, background: c.card }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div><h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 23 }}>{project.name}</h2><p style={{ margin: "5px 0 0", color: c.faint, fontSize: 13 }}>{project.conversations} conversations · {project.files} fichiers · {project.artifacts} artifacts</p></div>
                <Link href={`/projets/${project.id}`} style={{ alignSelf: "center", padding: "7px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 8, color: c.ink }}>Ouvrir</Link>
              </div>
              {project.instructions ? <p style={{ margin: "12px 0 0", color: c.muted, whiteSpace: "pre-wrap" }}>{project.instructions}</p> : null}
            </article>
          ))}
          {projects.length === 0 ? <p style={{ color: c.faint }}>Aucun projet pour l’instant.</p> : null}
        </div>
      </section>
    </main>
  );
}

const field = { width: "100%", padding: "9px 11px", border: `1.5px solid ${c.ink}`, borderRadius: 8, background: c.paper, color: c.ink, fontFamily: "inherit", fontSize: 14 } as const;
