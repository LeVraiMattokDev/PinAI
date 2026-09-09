"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SeatPurchaseForm } from "@/components/teams/SeatPurchaseForm";
import { teamBillingGrantsAccess } from "@/lib/organization-billing-rules";
import { c, f, line } from "@/lib/theme";

type Dashboard = {
  organization: {
    id: string; name: string; billing: { status: string; stripeSubscriptionId: string | null; currentPeriodEnd: string | null } | null;
    members: { userId: string; role: "OWNER" | "ADMIN" | "MEMBER"; user: { name: string | null; email: string } }[];
    seats: { id: string; userId: string | null; billingSource: "STRIPE" | "MANUAL"; plan: { id: string; name: string; priceMonthlyCents: number; currency: string }; user: { name: string | null; email: string } | null }[];
    invitations: { id: string; email: string; role: string; plannedSeatId: string | null; expiresAt: string }[];
    knowledgeDocuments: { id: string; name: string; mimeType: string; status: string; createdAt: string; _count: { chunks: number } }[];
  };
  membership: { role: "OWNER" | "ADMIN" | "MEMBER" };
  plans: { id: string; name: string; priceMonthlyCents: number; currency: string }[];
};
type Tab = "overview" | "members" | "seats" | "knowledge" | "billing" | "settings";

function TeamNextSteps({ organization, billingActive, setTab }: {
  organization: Dashboard["organization"];
  billingActive: boolean;
  setTab: (tab: Tab) => void;
}) {
  const availableSeats = unreservedSeats(organization).length;
  const needsMembers = availableSeats > 0 && organization.members.length <= 1;
  const needsKnowledge = organization.knowledgeDocuments.length === 0;
  const next = !billingActive
    ? { title: "Finalisez l'activation", text: "Le paiement doit être terminé avant que les sièges donnent accès au forfait.", tab: "billing" as Tab, action: "Finaliser le paiement" }
    : needsMembers
      ? { title: "Invitez votre équipe", text: `${availableSeats} siège${availableSeats > 1 ? "s sont disponibles" : " est disponible"}. Envoyez une invitation pour l'attribuer.`, tab: "members" as Tab, action: "Inviter un membre" }
      : needsKnowledge
        ? { title: "Ajoutez les connaissances utiles", text: "Importez vos guides ou procédures pour que PinAI puisse les consulter lorsqu'ils sont pertinents.", tab: "knowledge" as Tab, action: "Ajouter un document" }
        : { title: "Votre équipe est prête", text: "Les membres, les sièges et les connaissances sont configurés.", tab: "members" as Tab, action: "Voir les membres" };

  return <section style={{ ...card, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, flexWrap: "wrap", background: billingActive ? c.greenBg : c.blush }}><div><small style={eyebrow}>PROCHAINE ÉTAPE</small><h2 style={{ ...heading, margin: "5px 0" }}>{next.title}</h2><p style={{ margin: 0, color: c.muted, maxWidth: "62ch" }}>{next.text}</p></div><button type="button" onClick={() => setTab(next.tab)} style={button}>{next.action} →</button></section>;
}

export function TeamDashboard({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [data, setData] = useState<Dashboard | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      const res = await fetch(`/api/organizations/${organizationId}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Impossible de charger l'équipe.");
      setData(body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "L'équipe n'a pas pu être chargée. Réessayez dans un instant.");
      return;
    }
  }
  useEffect(() => { const timer = window.setTimeout(() => { void refresh(); }, 0); return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);
  async function action(path: string, payload: unknown) {
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Action impossible.");
      if (typeof body?.url === "string") {
        window.location.assign(body.url);
        return true;
      }
      await refresh();
      setNotice("Modification enregistrée.");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cette action n'a pas pu être terminée. Réessayez.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function openBilling(path: string) {
    if (path === "/api/billing/portal" && data && !data.organization.billing?.stripeSubscriptionId) {
      setTab("seats");
      setNotice("Choisissez les nouvelles places à acheter.");
      return;
    }
    setBusy(true); setError(null);
    try {
      const res = await fetch(path, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.url) throw new Error(body?.error ?? "La facturation n'a pas pu être ouverte.");
      window.location.assign(body.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La facturation n'a pas pu être ouverte.");
      setBusy(false);
    }
  }
  async function deleteTeam() {
    if (!window.confirm("Supprimer définitivement cette équipe, ses sièges, invitations et connaissances ? Les données personnelles des membres ne seront pas supprimées.")) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/organizations/${organizationId}`, { method: "DELETE" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "La suppression de l'équipe a échoué.");
      router.replace("/teams");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La suppression de l'équipe a échoué.");
      setBusy(false);
    }
  }
  if (!data) return <main className="team-dashboard-shell" style={shell}><p style={{ color: c.muted }}>{error ?? "Chargement de l'équipe…"}</p></main>;
  const { organization, membership } = data;
  const canManage = membership.role !== "MEMBER";
  const billingActive = organization.seats.some((seat) => seat.billingSource === "MANUAL")
    || teamBillingGrantsAccess(organization.billing?.status);
  const byPlan = new Map<string, typeof organization.seats>();
  for (const seat of organization.seats) byPlan.set(seat.plan.id, [...(byPlan.get(seat.plan.id) ?? []), seat]);
  return <main className="team-dashboard-shell" style={shell}>
    <header style={{ display: "flex", justifyContent: "space-between", gap: 20, alignItems: "flex-start", flexWrap: "wrap", paddingBottom: 24, borderBottom: `2px solid ${c.ink}` }}><div><Link href="/teams" style={{ fontSize: 13, color: c.muted }}>← Toutes les équipes</Link><h1 style={{ margin: "8px 0 4px", fontFamily: f.serif, fontSize: 44, fontWeight: 500 }}>{organization.name}</h1><p style={{ margin: 0, color: c.muted }}>Votre espace d&apos;équipe PinAI.</p></div><span style={{ padding: "7px 10px", border: `1.5px solid ${c.ink}`, borderRadius: 99, background: billingActive ? c.greenBg : c.blush, fontFamily: f.mono, fontSize: 12 }}>{billingActive ? "Accès actif" : "Paiement à finaliser"}</span></header>
    <nav aria-label="Sections de l'équipe" className="team-tabs" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "20px 0" }}>{([['overview','Vue d’ensemble'],['members','Membres'],['seats','Sièges'],['knowledge','Connaissances'],['billing','Facturation'],['settings','Paramètres']] as [Tab,string][]).map(([key,label]) => <button key={key} onClick={() => setTab(key)} style={{ padding: "8px 11px", background: tab === key ? c.blush : c.card, border: `1.5px solid ${c.ink}`, borderRadius: 8, cursor: "pointer", font: "inherit", fontSize: 13, fontWeight: tab === key ? 700 : 500 }}>{label}</button>)}</nav>
    {error ? <p style={{ padding: "10px 12px", background: c.redBg, color: c.red, borderRadius: 8 }}>{error}</p> : null}
    {notice ? <p role="status" style={{ padding: "10px 12px", background: c.greenBg, color: c.ink, borderRadius: 8 }}>{notice}</p> : null}
    {tab === "overview" ? <><TeamNextSteps organization={organization} billingActive={billingActive} setTab={setTab} /><Overview organization={organization} byPlan={byPlan} /></> : null}
    {tab === "members" ? <Members organization={organization} canManage={canManage} busy={busy} action={action} /> : null}
    {tab === "seats" ? <>
      {canManage ? <SeatPurchaseForm
        plans={data.plans}
        busy={busy}
        onPurchase={(seats) => action(
          `/api/organizations/${organization.id}/seats`,
          { action: "add_many", seats },
        )}
      /> : null}
      <Seats organization={organization} plans={data.plans} canManage={canManage} busy={busy} action={action} />
    </> : null}
    {tab === "knowledge" ? <Knowledge organization={organization} canManage={canManage} busy={busy} refresh={refresh} setBusy={setBusy} setError={setError} /> : null}
    {tab === "billing" ? <section style={card}><h2 style={heading}>Facturation centralisée</h2><p>Chaque siège garde le prix du forfait PinAI correspondant. Les membres ne partagent jamais leur quota.</p><p style={{ color: c.muted }}>État actuel : {billingStatusLabel(organization.billing?.status)}.</p>{membership.role === "OWNER" ? <button disabled={busy} onClick={() => void openBilling(billingActive ? "/api/billing/portal" : `/api/organizations/${organization.id}/billing/checkout`)} style={button}>{busy ? "Ouverture…" : billingActive ? organization.billing?.stripeSubscriptionId ? "Gérer la facturation" : "Acheter des places" : "Finaliser le paiement"}</button> : null}</section> : null}
    {tab === "settings" ? <Settings organization={organization} owner={membership.role === "OWNER"} busy={busy} refresh={refresh} setError={setError} onDelete={deleteTeam} /> : null}
  </main>;
}
function Overview({ organization, byPlan }: { organization: Dashboard["organization"]; byPlan: Map<string, Dashboard["organization"]["seats"]> }) { return <section style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16 }} className="team-overview-grid"><article style={card}><small style={eyebrow}>MEMBRES</small><strong style={number}>{organization.members.length}</strong><span style={{ color: c.muted }}>personnes dans l’équipe</span></article><article style={card}><small style={eyebrow}>INVITATIONS</small><strong style={number}>{organization.invitations.length}</strong><span style={{ color: c.muted }}>en attente</span></article><article style={card}><small style={eyebrow}>CONNAISSANCES</small><strong style={number}>{organization.knowledgeDocuments.length}</strong><span style={{ color: c.muted }}>documents indexés</span></article><article style={{ ...card, gridColumn: "1 / -1" }}><h2 style={heading}>Sièges</h2><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>{[...byPlan.values()].map((seats) => <div key={seats[0].plan.id} style={{ padding: 14, background: c.sand, borderRadius: 10 }}><strong>{seats[0].plan.name}</strong><p style={{ margin: "4px 0 0", color: c.muted }}>{seats.length} sièges · {seats.filter((seat) => seat.userId).length} utilisés · {seats.filter((seat) => !seat.userId).length} disponibles</p></div>)}</div></article></section> }
function Members({ organization, canManage, action, busy }: { organization: Dashboard["organization"]; canManage: boolean; action: (path: string, payload: unknown) => Promise<boolean>; busy: boolean }) {
  const [email, setEmail] = useState("");
  const [seatId, setSeatId] = useState("");
  const availableSeats = unreservedSeats(organization);
  async function invite(event: FormEvent) {
    event.preventDefault();
    if (await action(`/api/organizations/${organization.id}/invitations`, { email, role: "MEMBER", seatId: seatId || null })) {
      setEmail(""); setSeatId("");
    }
  }
  return <section style={card}><h2 style={heading}>Membres</h2>{canManage ? <form onSubmit={invite} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required placeholder="collegue@entreprise.ch" style={input}/><select value={seatId} onChange={(event) => setSeatId(event.target.value)} style={input}><option value="">Sans siège pour l’instant</option>{availableSeats.map((seat) => <option key={seat.id} value={seat.id}>{seat.plan.name}</option>)}</select><button disabled={busy} style={button}>Inviter</button></form> : null}<div style={{ display: "grid", gap: 8 }}>{organization.members.map((member) => <div key={member.userId} style={row}><span><strong>{member.user.name ?? member.user.email}</strong><small style={sub}>{member.user.email}</small></span><span style={{ marginLeft: "auto" }}>{member.role === "OWNER" ? "Propriétaire" : member.role === "ADMIN" ? "Admin" : "Membre"}</span>{canManage && member.role !== "OWNER" ? <><select value={member.role} disabled={busy} onChange={(event) => void action(`/api/organizations/${organization.id}/members`, { action: "role", userId: member.userId, role: event.target.value })} style={{ ...input, width: "auto" }}><option value="MEMBER">Membre</option><option value="ADMIN">Admin</option></select><button disabled={busy} onClick={() => window.confirm(`Retirer ${member.user.email} de l'équipe ?`) && void action(`/api/organizations/${organization.id}/members`, { action: "remove", userId: member.userId })} style={{ ...button, background: c.red }}>Retirer</button></> : null}</div>)}</div>{organization.invitations.length ? <><h3 style={{ marginTop: 24 }}>Invitations en attente</h3>{organization.invitations.map((invite) => <p key={invite.id} style={{ color: c.muted }}>{invite.email} · expire le {new Intl.DateTimeFormat("fr-CH").format(new Date(invite.expiresAt))}</p>)}</> : null}</section>;
}
function Seats({ organization, plans, canManage, action, busy }: { organization: Dashboard["organization"]; plans: Dashboard["plans"]; canManage: boolean; action: (path: string, payload: unknown) => Promise<boolean>; busy: boolean }) {
  const [planId, setPlanId] = useState(organization.seats[0]?.plan.id ?? plans[0]?.id ?? "");
  const reserved = reservedSeatIds(organization);
  return <section style={card}><h2 style={heading}>Sièges</h2>{canManage ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}><select value={planId} onChange={(event) => setPlanId(event.target.value)} style={input}>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select><button disabled={busy || !planId} onClick={() => void action(`/api/organizations/${organization.id}/seats`, { action: "add", planId, quantity: 1 })} style={button}>Ajouter un siège</button></div> : null}<div style={{ display: "grid", gap: 8 }}>{organization.seats.map((seat) => <div key={seat.id} style={row}><span><strong>{seat.plan.name}</strong><small style={sub}>{seat.user ? `${seat.user.name ?? seat.user.email} · ${seat.user.email}` : reserved.has(seat.id) ? "Réservé par une invitation" : "Disponible"}</small></span>{canManage ? seat.userId ? <button disabled={busy} onClick={() => void action(`/api/organizations/${organization.id}/seats`, { action: "unassign", seatId: seat.id })} style={button}>Libérer</button> : reserved.has(seat.id) ? null : <><select defaultValue="" disabled={busy} onChange={(event) => event.target.value && void action(`/api/organizations/${organization.id}/seats`, { action: "assign", seatId: seat.id, userId: event.target.value })} style={input}><option value="">Attribuer à…</option>{organization.members.filter((member) => !organization.seats.some((s) => s.userId === member.userId)).map((member) => <option key={member.userId} value={member.userId}>{member.user.name ?? member.user.email}</option>)}</select><button disabled={busy} onClick={() => window.confirm("Supprimer ce siège disponible ?") && void action(`/api/organizations/${organization.id}/seats`, { action: "remove", seatId: seat.id })} style={{ ...button, background: c.red }}>Supprimer</button></> : null}</div>)}</div></section>;
}
function Knowledge({ organization, canManage, busy, refresh, setBusy, setError }: { organization: Dashboard["organization"]; canManage: boolean; busy: boolean; refresh: () => Promise<void>; setBusy: (value: boolean) => void; setError: (value: string | null) => void }) {
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/organizations/${organization.id}/knowledge`, { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Import impossible.");
      formElement.reset(); await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Le document n'a pas pu être ajouté. Réessayez.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(documentId: string) {
    if (!window.confirm("Supprimer ce document des connaissances de l'équipe ?")) return;
    setBusy(true); setError(null);
    const res = await fetch(`/api/organizations/${organization.id}/knowledge/${documentId}`, { method: "DELETE" });
    if (!res.ok) setError((await res.json().catch(() => null))?.error ?? "Suppression impossible.");
    else await refresh();
    setBusy(false);
  }
  return <section style={card}><h2 style={heading}>Connaissances d&apos;entreprise</h2><p style={{ color: c.muted }}>PinAI recherche les passages pertinents avant de répondre. Seuls les membres de l&apos;équipe peuvent les retrouver.</p>{canManage ? <form onSubmit={upload} style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "18px 0" }}><input name="file" type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" required style={input}/><button disabled={busy} style={button}>{busy ? "Ajout…" : "Ajouter le document"}</button></form> : null}<div style={{ display: "grid", gap: 8 }}>{organization.knowledgeDocuments.map((document) => <div key={document.id} style={row}><span><strong>{document.name}</strong><small style={sub}>{document._count.chunks} passages · indexé</small></span>{canManage ? <button disabled={busy} onClick={() => void remove(document.id)} style={{ ...button, background: c.red }}>Supprimer</button> : null}</div>)}{organization.knowledgeDocuments.length === 0 ? <p style={{ color: c.muted }}>Aucun document pour l&apos;instant. Ajoutez un guide ou une procédure pour que PinAI puisse s&apos;en servir.</p> : null}</div></section>;
}

function reservedSeatIds(organization: Dashboard["organization"]) {
  return new Set(
    organization.invitations
      .filter((invitation) => invitation.plannedSeatId)
      .map((invitation) => invitation.plannedSeatId as string),
  );
}

function unreservedSeats(organization: Dashboard["organization"]) {
  const reserved = reservedSeatIds(organization);
  return organization.seats.filter((seat) => !seat.userId && !reserved.has(seat.id));
}

function Settings({ organization, owner, busy, refresh, setError, onDelete }: { organization: Dashboard["organization"]; owner: boolean; busy: boolean; refresh: () => Promise<void>; setError: (value: string | null) => void; onDelete: () => Promise<void> }) { const [name, setName] = useState(organization.name); async function save(event: FormEvent) { event.preventDefault(); const res = await fetch(`/api/organizations/${organization.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }); if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? "Modification impossible."); return; } await refresh(); } return <section style={card}><h2 style={heading}>Paramètres</h2><form onSubmit={save} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input disabled={!owner || busy} value={name} onChange={(event) => setName(event.target.value)} style={input}/>{owner ? <button disabled={busy} style={button}>Enregistrer</button> : null}</form>{owner ? <section style={{ marginTop: 28, paddingTop: 20, borderTop: `1.5px solid ${line(.25)}` }}><h3 style={{ margin: 0, fontFamily: f.serif, fontSize: 21, color: c.red }}>Supprimer l&apos;équipe</h3><p style={{ color: c.muted }}>La facturation est arrêtée. Les conversations, fichiers et données personnelles des membres restent sur leurs comptes.</p><button type="button" disabled={busy} onClick={() => void onDelete()} style={{ ...button, background: c.red, color: c.card }}>{busy ? "Suppression…" : "Supprimer définitivement l'équipe"}</button></section> : null}</section> }
const shell = { maxWidth: 1120, margin: "0 auto", padding: "48px 40px 80px", fontFamily: f.sans, color: c.ink };
const card = { padding: 20, background: c.card, border: `1.5px solid ${c.ink}`, borderRadius: 14 };
const heading = { margin: "0 0 12px", fontFamily: f.serif, fontSize: 28, fontWeight: 500 };
const number = { display: "block", margin: "8px 0", fontFamily: f.serif, fontSize: 40, fontWeight: 500 };
const eyebrow = { fontFamily: f.mono, fontSize: 11, color: c.faint, letterSpacing: ".08em" };
const input = { padding: "9px 10px", background: c.paper, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 8, font: "inherit" };
const button = { padding: "9px 11px", background: c.accent, color: c.card, border: `1.5px solid ${c.ink}`, borderRadius: 8, font: "inherit", fontWeight: 700, cursor: "pointer" };
function billingStatusLabel(status: string | undefined) { return status === "active" ? "accès actif" : status === "trialing" ? "période d'essai" : status === "past_due" ? "paiement en retard" : status === "canceled" ? "annulé" : "paiement à finaliser"; }
const row = { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const, padding: "10px 0", borderTop: `1px solid ${line(.18)}` };
const sub = { display: "block", marginTop: 2, color: c.muted, fontSize: 12 };
