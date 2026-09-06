"use client";
import Link from "next/link";
import { useState } from "react";
import { c, f } from "@/lib/theme";

export function ArchivesView({ initial }: { initial: { id: string; title: string }[] }) {
  const [items, setItems] = useState(initial);
  async function restore(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived: false }) });
    if (res.ok) setItems((all) => all.filter((item) => item.id !== id));
  }
  return <main style={{ maxWidth: 800, margin: "0 auto", padding: "42px 24px", color: c.ink }}><Link href="/chat" style={{ color: c.accent }}>← Chat</Link><h1 style={{ fontFamily: f.serif, fontWeight: 500, fontSize: 38 }}>Archives</h1><div style={{ display: "grid", gap: 10 }}>{items.map((item) => <div key={item.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "11px 13px", background: c.card, border: `1.5px solid ${c.ink}`, borderRadius: 10 }}><span style={{ flex: 1 }}>{item.title}</span><button onClick={() => void restore(item.id)} style={{ padding: "6px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 7, background: c.sand, cursor: "pointer" }}>Restaurer</button></div>)}{items.length === 0 ? <p style={{ color: c.faint }}>Aucune conversation archivée.</p> : null}</div></main>;
}
