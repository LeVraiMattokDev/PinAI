"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f } from "@/lib/theme";

type FileItem = { id: string; name: string; mimeType: string | null; truncated: boolean; createdAt: string };

export function ProjectDetailView({ project, initialFiles, conversations }: { project: { id: string; name: string; instructions: string }; initialFiles: FileItem[]; conversations: { id: string; title: string }[] }) {
  const router = useRouter();
  const [files, setFiles] = useState(initialFiles);
  const [name, setName] = useState(project.name);
  const [instructions, setInstructions] = useState(project.instructions);
  const [projectSaving, setProjectSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function upload(file: File | undefined) {
    if (!file || uploading) return;
    setUploading(true); setError(null);
    try {
      const body = new FormData(); body.append("file", file);
      const res = await fetch(`/api/projects/${project.id}/files`, { method: "POST", body });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Import impossible.");
      setFiles((all) => [{ ...json.file, createdAt: new Date(json.file.createdAt).toISOString() }, ...all]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Import impossible."); }
    finally { setUploading(false); }
  }
  async function remove(id: string) {
    const res = await fetch(`/api/projects/${project.id}/files/${id}`, { method: "DELETE" });
    if (res.ok) setFiles((all) => all.filter((file) => file.id !== id));
  }
  async function saveProject() {
    if (!name.trim() || projectSaving) return;
    setProjectSaving(true);
    const res = await fetch(`/api/projects/${project.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, instructions }) });
    if (!res.ok) setError("Les consignes du projet n'ont pas pu être enregistrées.");
    setProjectSaving(false);
  }
  async function deleteProject() {
    if (!window.confirm(`Supprimer le projet « ${name} » ? Les conversations seront conservées, sans projet.`)) return;
    const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    if (res.ok) router.push("/projets");
    else setError("Le projet n'a pas pu être supprimé.");
  }
  return <main style={{ maxWidth: 900, margin: "0 auto", padding: "42px 24px", color: c.ink }}>
    <Link href="/projets" style={{ color: c.accent }}>← Projets</Link>
    <header style={{ margin: "20px 0 26px" }}><h1 style={{ margin: 0, fontFamily: f.serif, fontSize: 38, fontWeight: 500 }}>{name}</h1><div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}><Link href={`/chat?p=${project.id}`} style={{ padding: "9px 13px", background: c.accent, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 9, fontWeight: 600 }}>Nouvelle conversation dans ce projet</Link><Link href={`/artifacts?projectId=${project.id}`} style={{ padding: "9px 13px", background: c.sand, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 9 }}>Artifacts du projet</Link></div></header>
    <section style={{ marginBottom: 20, padding: 20, border: `2px solid ${c.ink}`, borderRadius: 14, background: c.card }}><h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500 }}>Consignes du projet</h2><input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nom du projet" style={{ width: "100%", marginTop: 12, padding: "9px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 8, background: c.paper }} /><textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={5} aria-label="Consignes du projet" style={{ width: "100%", marginTop: 10, padding: "9px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 8, background: c.paper, resize: "vertical" }} /><div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}><HButton onClick={() => void saveProject()} style={{ padding: "8px 12px", background: c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>{projectSaving ? "Enregistrement…" : "Enregistrer les consignes"}</HButton><HButton onClick={() => void deleteProject()} style={{ padding: "8px 12px", background: "transparent", color: c.accent, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>Supprimer le projet</HButton></div></section>
    <section style={{ padding: 20, border: `2px solid ${c.ink}`, borderRadius: 14, background: c.card }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}><div><h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500 }}>Fichiers de référence</h2><p style={{ margin: "3px 0 0", color: c.faint, fontSize: 13 }}>PDF, Word, texte, Markdown, CSV et JSON. Leur texte accompagne les conversations de ce projet.</p></div><input ref={input} type="file" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /><HButton onClick={() => input.current?.click()} style={{ padding: "8px 12px", background: c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer" }}>{uploading ? "Import…" : "Ajouter un fichier"}</HButton></div>{error ? <p style={{ color: c.red }}>{error}</p> : null}<div style={{ display: "grid", gap: 8, marginTop: 18 }}>{files.map((file) => <div key={file.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 9 }}><span style={{ flex: 1 }}>{file.name}{file.truncated ? " · extrait raccourci" : ""}</span><button onClick={() => void remove(file.id)} style={{ border: "none", background: "transparent", color: c.accent, cursor: "pointer" }}>Retirer</button></div>)}{files.length === 0 ? <p style={{ color: c.faint }}>Aucun fichier de référence.</p> : null}</div></section>
    <section style={{ marginTop: 20, padding: 20, border: `2px solid ${c.ink}`, borderRadius: 14, background: c.card }}><h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500 }}>Conversations</h2><div style={{ display: "grid", gap: 8, marginTop: 14 }}>{conversations.map((conversation) => <Link key={conversation.id} href={`/chat?c=${conversation.id}`} style={{ padding: "9px 10px", color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 9 }}>{conversation.title}</Link>)}{conversations.length === 0 ? <p style={{ color: c.faint }}>Aucune conversation dans ce projet.</p> : null}</div></section>
  </main>;
}
