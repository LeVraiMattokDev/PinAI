"use client";

import { useCallback, useEffect, useState } from "react";
import { c } from "@/lib/theme";

type DisplayStatus = "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED" | "STALE";
type Task = {
  id: string;
  task: string;
  displayStatus: DisplayStatus;
  assistantName: string | null;
  model: string | null;
  llmProvider: string | null;
  requestCount: number;
  toolErrorCount: number;
  lastError: string | null;
  errorStage: string | null;
  durationMs: number | null;
  startedAt: string;
  user: { id: string; name: string | null; email: string };
};

type Data = {
  days: number;
  summary: {
    tasks: number;
    users: number;
    running: number;
    stale: number;
    completed: number;
    failed: number;
    cancelled: number;
    averageDurationMs: number;
    requests: number;
    toolErrors: number;
  };
  models: { assistantName: string | null; model: string | null; tasks: number }[];
  tasks: Task[];
};

const STATUS: Record<DisplayStatus, { label: string; color: string; background: string }> = {
  RUNNING: { label: "En cours", color: c.greenText, background: c.greenBg },
  COMPLETED: { label: "Terminée", color: c.greenText, background: c.greenBg },
  FAILED: { label: "Échec", color: c.red, background: c.redBg },
  CANCELLED: { label: "Arrêtée", color: c.muted, background: c.sand },
  STALE: { label: "Interrompue", color: "#9C6B22", background: c.amberBg },
};

const date = new Intl.DateTimeFormat("fr-CH", { dateStyle: "short", timeStyle: "short" });

function duration(milliseconds: number | null) {
  if (milliseconds === null) return "—";
  const seconds = Math.round(milliseconds / 1000);
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

export function PinCodePanel({ onError }: { onError: (message: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [days, setDays] = useState("30");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    const params = new URLSearchParams({ days, status });
    if (query.trim()) params.set("q", query.trim());
    try {
      const response = await fetch(`/api/admin/pincode?${params}`, { signal });
      const body = await response.json().catch(() => null) as Data | { error?: string } | null;
      if (!response.ok) throw new Error(body && "error" in body ? body.error : "Impossible de charger l'activité PinCode.");
      setData(body as Data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      onError(error instanceof Error ? error.message : "Impossible de charger l'activité PinCode.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [days, onError, query, status]);

  useEffect(() => {
    const controller = new AbortController();
    const delay = window.setTimeout(() => void load(controller.signal), 250);
    const refresh = window.setInterval(() => void load(), 15_000);
    return () => {
      window.clearTimeout(delay);
      window.clearInterval(refresh);
      controller.abort();
    };
  }, [load]);

  const cards = data ? [
    ["Utilisateurs", data.summary.users, `${data.summary.tasks} tâches`],
    ["En cours", data.summary.running, data.summary.stale ? `${data.summary.stale} interrompue(s)` : "aucune interrompue"],
    ["Erreurs", data.summary.failed, `${data.summary.toolErrors} erreur(s) d'outil`],
    ["Durée moyenne", duration(data.summary.averageDurationMs), `${data.summary.requests} appels modèle`],
  ] : [];

  return (
    <div className="pincode-admin" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <section className="pincode-admin-cards">
        {cards.map(([label, value, note]) => (
          <div key={String(label)} className="pincode-admin-card">
            <span>{label}</span><strong>{value}</strong><small>{note}</small>
          </div>
        ))}
      </section>

      <section className="pincode-admin-filters">
        <label>
          <span>Rechercher</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Utilisateur, tâche, modèle ou erreur" />
        </label>
        <label>
          <span>État</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="ALL">Tous</option><option value="RUNNING">En cours</option><option value="COMPLETED">Terminées</option>
            <option value="FAILED">Échecs</option><option value="STALE">Interrompues</option><option value="CANCELLED">Arrêtées</option>
          </select>
        </label>
        <label>
          <span>Période</span>
          <select value={days} onChange={(event) => setDays(event.target.value)}>
            <option value="1">24 heures</option><option value="7">7 jours</option><option value="30">30 jours</option><option value="90">90 jours</option>
          </select>
        </label>
        <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Actualisation…" : "Actualiser"}</button>
      </section>

      {data?.models.length ? (
        <section className="pincode-admin-models">
          <div><h2>Modèles utilisés</h2><p>Noms publics et routage technique, réservés à l’administration.</p></div>
          <div>{data.models.map((model) => <span key={`${model.assistantName}-${model.model}`}><b>{model.assistantName ?? "Automatique"}</b><code>{model.model ?? "—"}</code><em>{model.tasks} tâche(s)</em></span>)}</div>
        </section>
      ) : null}

      <section className="pincode-admin-list">
        <div className="pincode-admin-list-heading">
          <div><h2>Activité récente</h2><p>Les secrets et blocs de code sont masqués. Aucun contenu de fichier n’est collecté.</p></div>
          <small>100 résultats maximum</small>
        </div>
        {loading && !data ? <p>Chargement de l’activité…</p> : null}
        {!loading && data?.tasks.length === 0 ? <p>Aucune tâche PinCode ne correspond à ces filtres.</p> : null}
        <div className="pincode-admin-task-list">
          {data?.tasks.map((task) => {
            const display = STATUS[task.displayStatus];
            return (
              <article key={task.id} className="pincode-admin-task">
                <div className="pincode-admin-task-main">
                  <div className="pincode-admin-task-title"><span style={{ color: display.color, background: display.background }}>{display.label}</span><strong>{task.task}</strong></div>
                  <div className="pincode-admin-task-user"><b>{task.user.name ?? task.user.email}</b><span>{task.user.email}</span></div>
                </div>
                <div className="pincode-admin-task-meta">
                  <span><small>Assistant</small>{task.assistantName ?? "Automatique"}</span>
                  <span><small>Modèle</small><code>{task.model ?? "—"}</code></span>
                  <span><small>Appels</small>{task.requestCount}</span>
                  <span><small>Durée</small>{duration(task.durationMs)}</span>
                  <span><small>Démarrée</small>{date.format(new Date(task.startedAt))}</span>
                </div>
                {task.lastError ? <div className="pincode-admin-error"><b>{task.errorStage ? `${task.errorStage} · ` : ""}Erreur collectée</b><span>{task.lastError}</span></div> : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
