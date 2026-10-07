"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Segment } from "@/components/ui/Segment";
import { c } from "@/lib/theme";

type DisplayStatus = "RUNNING" | "WARNING" | "BLOCKED" | "WAITING" | "COMPLETED" | "COMPLETED_WITH_WARNINGS" | "FAILED" | "CANCELLED" | "STALE";
type Task = {
  id: string;
  task: string;
  displayStatus: DisplayStatus;
  assistantName: string | null;
  model: string | null;
  llmProvider: string | null;
  requestCount: number;
  toolErrorCount: number;
  providerErrorCount: number;
  eventCount: number;
  clientVersion: string | null;
  platform: string | null;
  lastHeartbeatAt: string;
  lastError: string | null;
  errorStage: string | null;
  durationMs: number | null;
  startedAt: string;
  user: { id: string; name: string | null; email: string };
};

type Data = {
  days: number;
  retentionDays: number;
  page: number;
  pages: number;
  total: number;
  summary: {
    tasks: number;
    users: number;
    running: number;
    warning: number;
    blocked: number;
    waiting: number;
    stale: number;
    completed: number;
    completedWithWarnings: number;
    failed: number;
    cancelled: number;
    averageDurationMs: number | null;
    requests: number;
    toolErrors: number;
    providerErrors: number;
  };
  models: { assistantName: string | null; model: string | null; llmProvider: string | null; tasks: number }[];
  tasks: Task[];
};

const STATUS: Record<DisplayStatus, { label: string; color: string; background: string }> = {
  RUNNING: { label: "En cours", color: c.greenText, background: c.greenBg },
  WARNING: { label: "Avertissement", color: c.amber, background: c.amberBg },
  BLOCKED: { label: "Bloquée", color: c.red, background: c.redBg },
  WAITING: { label: "Attend une réponse", color: c.amber, background: c.amberBg },
  COMPLETED: { label: "Terminée", color: c.greenText, background: c.greenBg },
  COMPLETED_WITH_WARNINGS: { label: "Terminée avec réserves", color: c.amber, background: c.amberBg },
  FAILED: { label: "Échec", color: c.red, background: c.redBg },
  CANCELLED: { label: "Annulée", color: c.muted, background: c.sand },
  STALE: { label: "Sans nouvelles", color: c.amber, background: c.amberBg },
};

const EVENT_LABELS: Record<string, string> = {
  "task.started": "Démarrage", "task.completed": "Fin", "task.failed": "Échec final", "task.cancelled": "Annulation",
  "task.blocked": "Blocage", "task.waiting": "Attente d’une réponse", "task.resumed": "Reprise", "task.heartbeat": "Signal de présence",
  "tool.failed": "Erreur d’outil", "provider.failed": "Erreur du fournisseur", "model.requested": "Appel modèle confirmé", verification: "Vérification",
};
type TaskEvent = {
  id: string; event: string; source: string; status: DisplayStatus | null; detail: string | null; error: string | null;
  stage: string | null; clientVersion: string | null; platform: string | null; model: string | null; llmProvider: string | null; createdAt: string;
};
type EventData = { events: TaskEvent[]; page: number; total: number; hasMore: boolean };

function TaskEvents({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<EventData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const load = useCallback(async (page: number) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ task_id: task.id, events_page: String(page) });
      const response = await fetch(`/api/admin/pincode?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error("Impossible de charger les événements.");
      const result = await response.json() as EventData;
      if (!controller.signal.aborted) setData((previous) => ({ ...result, events: page > 1 && previous ? [...previous.events, ...result.events] : result.events }));
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Erreur de chargement.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, [task.id]);
  useEffect(() => () => requestRef.current?.abort(), []);
  return <div className="pincode-admin-events">
    <button type="button" aria-expanded={open} onClick={() => { if (!open) void load(1); else requestRef.current?.abort(); setOpen(!open); }}>{open ? "Masquer" : "Afficher"} l’historique ({task.eventCount})</button>
    {open ? <div>
      <p>Ordre de réception serveur. État déclaré par le client ; appels modèle confirmés côté serveur.</p>
      <button type="button" disabled={busy} onClick={() => void load(1)}>Actualiser l’historique</button>
      {error ? <p role="alert">{error}</p> : null}
      {!busy && data?.events.length === 0 ? <p>Aucun événement conservé pour cette tâche ancienne.</p> : null}
      <ol>{data?.events.map((event) => <li key={event.id}>
        <div><time dateTime={event.createdAt}>{date.format(new Date(event.createdAt))}</time><b>{EVENT_LABELS[event.event] ?? event.event}</b><small>{event.source === "SERVER" ? "Serveur" : "Client"}{event.status ? ` · ${STATUS[event.status]?.label ?? event.status}` : ""}</small></div>
        {event.stage ? <small>Étape : {event.stage}</small> : null}
        {event.detail ? <p>{event.detail}</p> : null}
        {event.error ? <p className="pincode-admin-event-error">{event.error}</p> : null}
        {event.model ? <code>{event.llmProvider} · {event.model}</code> : null}
        {event.clientVersion || event.platform ? <small>{event.clientVersion ?? "Version inconnue"} · {event.platform ?? "Plateforme inconnue"}</small> : null}
      </li>)}</ol>
      {busy ? <p role="status">Chargement…</p> : null}
      {data?.hasMore ? <button type="button" disabled={busy} onClick={() => void load(data.page + 1)}>Charger la suite ({data.events.length}/{data.total})</button> : null}
    </div> : null}
  </div>;
}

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
  const [errorKind, setErrorKind] = useState("ALL");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const requestRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const signal = controller.signal;
    setLoading(true);
    const params = new URLSearchParams({ days, status, error_kind: errorKind, page: String(page) });
    if (query.trim()) params.set("q", query.trim());
    try {
      const response = await fetch(`/api/admin/pincode?${params}`, { signal });
      const body = await response.json().catch(() => null) as Data | { error?: string } | null;
      if (!response.ok) throw new Error(body && "error" in body ? body.error : "Impossible de charger l'activité PinCode.");
      if (!signal.aborted) setData(body as Data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      onError(error instanceof Error ? error.message : "Impossible de charger l'activité PinCode.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [days, errorKind, onError, page, query, status]);

  useEffect(() => {
    const delay = window.setTimeout(() => void load(), 250);
    const refresh = window.setInterval(() => void load(), 15_000);
    return () => {
      window.clearTimeout(delay);
      window.clearInterval(refresh);
      requestRef.current?.abort();
    };
  }, [load]);

  const cards = data ? [
    ["Utilisateurs", data.summary.users, `${data.summary.tasks} tâches`],
    ["En cours", data.summary.running, `${data.summary.waiting} en attente · ${data.summary.blocked} bloquée(s) · ${data.summary.warning} avertissement(s)`],
    ["Échecs finaux", data.summary.failed, `${data.summary.toolErrors} erreur(s) d'outil · ${data.summary.providerErrors} fournisseur`],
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
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Utilisateur, tâche, modèle, version ou erreur" />
        </label>
        <label>
          <span>État</span>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="ALL">Tous</option><option value="RUNNING">En cours</option><option value="COMPLETED">Terminées</option>
            <option value="WARNING">Avertissements</option><option value="BLOCKED">Bloquées</option><option value="WAITING">En attente</option>
            <option value="COMPLETED_WITH_WARNINGS">Terminées avec réserves</option>
            <option value="FAILED">Échecs</option><option value="STALE">Sans nouvelles</option><option value="CANCELLED">Annulées</option>
          </select>
        </label>
        <div className="pincode-admin-periode">
          <span>Période</span>
          <Segment
            aria-label="Période"
            size="sm"
            value={days}
            onChange={(v) => { setDays(v); setPage(1); }}
            items={[{ value: "1", label: "24 h" }, { value: "7", label: "7 j" }, { value: "30", label: "30 j" }, { value: "90", label: "90 j" }]}
          />
        </div>
        <label><span>Origine des erreurs</span><select value={errorKind} onChange={(event) => { setErrorKind(event.target.value); setPage(1); }}><option value="ALL">Toutes</option><option value="TOOL">Outil</option><option value="PROVIDER">Fournisseur IA</option></select></label>
        <button type="button" onClick={() => void load()} disabled={loading}>{loading ? "Actualisation…" : "Actualiser"}</button>
      </section>

      {data?.models.length ? (
        <section className="pincode-admin-models">
          <div><h2>Dernier modèle confirmé par tâche</h2><p>Appels constatés par le serveur. Routage technique réservé à l’administration.</p></div>
          <div>{data.models.map((model) => <span key={`${model.assistantName}-${model.model}-${model.llmProvider}`}><b>{model.assistantName ?? "Automatique"}</b><code>{model.llmProvider} · {model.model ?? "—"}</code><em>{model.tasks} tâche(s)</em></span>)}</div>
        </section>
      ) : null}

      <section className="pincode-admin-list">
        <div className="pincode-admin-list-heading">
          <div><h2>Activité récente</h2><p>Résumés de tâches, erreurs et vérifications, versions et plateformes sont collectés. Le filtrage des secrets est imparfait : ne transmettez pas de données sensibles. Conservation : {data?.retentionDays ?? 30} jours.</p><p>Totaux sur les filtres actifs · {data?.summary.completed ?? 0} terminée(s) · {data?.summary.completedWithWarnings ?? 0} avec réserves · {data?.summary.cancelled ?? 0} annulée(s) · {data?.summary.stale ?? 0} sans nouvelles depuis 15 min.</p></div>
          <small>{data?.total ?? 0} résultat(s)</small>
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
                  <span><small>Dernier signal</small>{date.format(new Date(task.lastHeartbeatAt))}</span>
                  <span><small>Client</small>{task.clientVersion ?? "Ancienne version"} · {task.platform ?? "—"}</span>
                  <span><small>Erreurs</small>{task.toolErrorCount} outil · {task.providerErrorCount} fournisseur</span>
                </div>
                {task.lastError ? <div className="pincode-admin-error"><b>{task.errorStage ? `${task.errorStage} · ` : ""}Erreur collectée</b><span>{task.lastError}</span></div> : null}
                <TaskEvents task={task} />
              </article>
            );
          })}
        </div>
        <nav className="pincode-admin-pagination" aria-label="Pagination de l’activité PinCode"><button type="button" disabled={loading || (data?.page ?? 1) <= 1} onClick={() => setPage(Math.max(1, (data?.page ?? page) - 1))}>Précédent</button><span>Page {data?.page ?? 1} / {data?.pages ?? 1}</span><button type="button" disabled={loading || (data?.page ?? 1) >= (data?.pages ?? 1)} onClick={() => setPage((data?.page ?? page) + 1)}>Suivant</button></nav>
      </section>
    </div>
  );
}
