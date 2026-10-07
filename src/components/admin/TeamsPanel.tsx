"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { Interrupteur } from "@/components/ui/Interrupteur";
import { SeatBundlePicker, selectedSeatBundle } from "@/components/teams/SeatBundlePicker";
import { SeatPurchaseForm } from "@/components/teams/SeatPurchaseForm";
import type { AdminPlan } from "@/components/admin/types";
import { forfaitPourSieges, teamBillingGrantsAccess } from "@/lib/organization-billing-rules";
import { c, f, line } from "@/lib/theme";

type TeamListItem = {
  id: string;
  name: string;
  members: number;
  seats: number;
  usedSeats: number;
  pendingInvitations: number;
  documents: number;
  owner: { id: string; name: string | null; email: string };
  billing: { status: string; stripeSubscriptionId: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
};

type TeamDetail = {
  id: string;
  name: string;
  owner: TeamListItem["owner"];
  billing: { status: string; stripeCustomerId: string | null; stripeSubscriptionId: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean } | null;
  members: { userId: string; role: "OWNER" | "ADMIN" | "MEMBER"; user: { name: string | null; email: string; blocked: boolean } }[];
  seats: { id: string; userId: string | null; plan: { id: string; name: string; priceMonthlyCents: number; currency: string }; user: { name: string | null; email: string } | null }[];
  invitations: { id: string; email: string; role: "ADMIN" | "MEMBER" | "OWNER"; plannedSeatId: string | null; status: string; expiresAt: string }[];
  knowledgeDocuments: { id: string; name: string; mimeType: string; status: string; createdAt: string; _count: { chunks: number } }[];
  auditEvents: { id: string; action: string; createdAt: string; actor: { name: string | null; email: string } | null }[];
};

const input = {
  minWidth: 0,
  padding: "8px 10px",
  background: c.paper,
  border: `1px solid ${c.edge}`,
  borderRadius: 8,
  color: c.ink,
  font: "inherit",
} as const;

const button = {
  padding: "7px 10px",
  background: c.card,
  border: `1px solid ${c.edge}`,
  borderRadius: 8,
  color: c.ink,
  cursor: "pointer",
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
} as const;

export function TeamsPanel({ plans, onError }: { plans: AdminPlan[]; onError: (message: string | null) => void }) {
  const router = useRouter();
  const [teams, setTeams] = useState<TeamListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<TeamDetail | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  // La même règle que les routes : payants, publics ou réservés à l'équipe.
  const purchasablePlans = useMemo(() => plans.filter((plan) => forfaitPourSieges(plan, null)), [plans]);
  const teamPlans = useMemo(() => plans.filter((plan) => forfaitPourSieges(plan, selectedId)), [plans, selectedId]);
  const [creationQuantities, setCreationQuantities] = useState<Record<string, number>>(() => {
    const initial = plans.find((plan) => forfaitPourSieges(plan, null));
    return initial ? { [initial.id]: 1 } : {};
  });
  const [complimentary, setComplimentary] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [memberSeatId, setMemberSeatId] = useState("");
  const [newSeatPlanId, setNewSeatPlanId] = useState(() => plans.find((plan) => forfaitPourSieges(plan, null))?.id ?? "");
  const selectedCreationPlan = useMemo(
    () => purchasablePlans.find((plan) => (creationQuantities[plan.id] ?? 0) > 0) ?? null,
    [creationQuantities, purchasablePlans],
  );
  const creationTotal = selectedCreationPlan
    ? formatMoney(
        purchasablePlans.reduce((sum, plan) => sum + plan.priceMonthlyCents * (creationQuantities[plan.id] ?? 0), 0),
        selectedCreationPlan.currency,
      )
    : null;
  const creationSeatCount = selectedSeatBundle(creationQuantities)
    .reduce((total, seat) => total + seat.quantity, 0);
  const creationRequiresPayment = purchasablePlans.some(
    (plan) => plan.priceMonthlyCents > 0 && (creationQuantities[plan.id] ?? 0) > 0,
  );

  const loadTeams = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/organizations${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Impossible de charger les équipes.");
      setTeams(body.organizations ?? []);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Impossible de charger les équipes.");
    } finally {
      setLoading(false);
    }
  }, [onError]);

  async function loadTeam(id: string) {
    setSelectedId(id);
    setSelected(null);
    setPaymentUrl(null);
    try {
      const res = await fetch(`/api/admin/organizations/${id}`);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Impossible d'ouvrir cette équipe.");
      setSelected(body.organization);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Impossible d'ouvrir cette équipe.");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTeams(""), 0);
    return () => window.clearTimeout(timer);
  }, [loadTeams]);

  async function action(payload: Record<string, unknown>) {
    if (!selected) return false;
    setBusy(true);
    onError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/organizations/${selected.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "L'action a échoué.");
      await Promise.all([loadTeam(selected.id), loadTeams(search)]);
      if (typeof body?.url === "string") {
        setPaymentUrl(body.url);
        setNotice("Lien de paiement prêt. Les nouvelles places seront ajoutées après le paiement.");
      } else {
        setNotice(adminActionSuccess(payload.action));
      }
      router.refresh();
      return true;
    } catch (error) {
      onError(error instanceof Error ? error.message : "L'action a échoué.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function createTeam(event: FormEvent) {
    event.preventDefault();
    if (selectedSeatBundle(creationQuantities).length === 0) return;
    setBusy(true);
    onError(null);
    try {
      const res = await fetch("/api/admin/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teamName,
          ownerEmail,
          seats: selectedSeatBundle(creationQuantities),
          complimentary,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Création impossible.");
      setTeamName("");
      setOwnerEmail("");
      setComplimentary(false);
      await loadTeams("");
      setPaymentUrl(body.paymentUrl ?? null);
      if (body.pending) {
        setSelectedId(null);
        setSelected(null);
        setNotice("Le lien de paiement est prêt. L'équipe sera créée uniquement après son règlement.");
      } else {
        await loadTeam(body.organizationId);
        setNotice(body.complimentary
          ? "Équipe offerte et immédiatement active. Aucun paiement ne sera demandé."
          : "Équipe créée et immédiatement active.");
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function preparePayment() {
    if (!selected) return;
    setBusy(true); onError(null); setNotice(null); setPaymentUrl(null);
    try {
      const res = await fetch(`/api/admin/organizations/${selected.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "billing.checkout" }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.url) throw new Error(body?.error ?? "Le lien de paiement n'a pas pu être créé.");
      setPaymentUrl(body.url);
      setNotice("Lien de paiement prêt. Envoyez-le au propriétaire de l'équipe.");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Le lien de paiement n'a pas pu être créé.");
    } finally {
      setBusy(false);
    }
  }

  async function rename() {
    if (!selected) return;
    const name = window.prompt("Nom de l'équipe", selected.name);
    if (!name?.trim() || name.trim() === selected.name) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/organizations/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Modification impossible.");
      await Promise.all([loadTeam(selected.id), loadTeams(search)]);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteTeam() {
    if (!selected) return;
    if (!window.confirm(`Supprimer définitivement l'équipe « ${selected.name} » ? Sa facturation sera arrêtée. Les données personnelles des membres resteront intactes.`)) return;
    setBusy(true); onError(null); setNotice(null);
    try {
      const res = await fetch(`/api/admin/organizations/${selected.id}`, { method: "DELETE" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Suppression impossible.");
      setSelected(null);
      setSelectedId(null);
      setPaymentUrl(null);
      await loadTeams(search);
      setNotice("Équipe supprimée et facturation arrêtée.");
      router.refresh();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadKnowledge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!(form.get("file") instanceof File)) return;
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(`/api/admin/organizations/${selected.id}/knowledge`, {
        method: "POST",
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Le document n'a pas pu être ajouté.");
      formElement.reset();
      await Promise.all([loadTeam(selected.id), loadTeams(search)]);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Le document n'a pas pu être ajouté.");
    } finally {
      setBusy(false);
    }
  }

  const reservedSeatIds = new Set(selected?.invitations.filter((invitation) => invitation.status === "PENDING" && new Date(invitation.expiresAt) > new Date() && invitation.plannedSeatId).map((invitation) => invitation.plannedSeatId as string) ?? []);
  const freeSeats = selected?.seats.filter((seat) => !seat.userId && !reservedSeatIds.has(seat.id)) ?? [];
  const assignableMembers = selected?.members.filter((member) => !selected.seats.some((seat) => seat.userId === member.userId)) ?? [];
  const complimentaryTeam = Boolean(
    selected &&
    teamBillingGrantsAccess(selected.billing?.status) &&
    !selected.billing?.stripeSubscriptionId &&
    selected.seats.some((seat) => seat.plan.priceMonthlyCents > 0),
  );

  return (
    <>{notice ? <p role="status" style={{ margin: "0 0 14px", padding: "10px 12px", background: c.greenBg, border: `1.5px solid ${c.green}`, borderRadius: 9 }}>{notice}</p> : null}{paymentUrl ? <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "0 0 14px", padding: 10, background: c.sand, border: `1px solid ${line(.24)}`, borderRadius: 9 }}><strong>Lien de paiement</strong><input aria-label="Lien de paiement" readOnly value={paymentUrl} style={{ ...input, flex: "1 1 260px" }}/><HButton onClick={() => void navigator.clipboard.writeText(paymentUrl).then(() => setNotice("Lien de paiement copié.")).catch(() => onError("La copie a échoué. Sélectionnez le lien manuellement."))} style={button}>Copier</HButton><a href={paymentUrl} target="_blank" rel="noreferrer" style={{ ...button, display: "inline-block" }}>Ouvrir</a></div> : null}<div style={{ display: "grid", gridTemplateColumns: "minmax(280px, .8fr) minmax(0, 1.7fr)", gap: 18 }} className="admin-teams-layout">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <section style={card}>
          <h2 style={heading}>Créer une équipe</h2>
          <p style={hint}>Choisissez le propriétaire. Pour une équipe payante, elle sera créée après le règlement du lien Stripe.</p>
          <form onSubmit={createTeam} style={{ display: "grid", gap: 9, marginTop: 14 }}>
            <SeatBundlePicker plans={purchasablePlans} quantities={creationQuantities} onChange={setCreationQuantities} disabled={busy} />
            <label style={label}>Nom de l&apos;équipe<input required value={teamName} onChange={(event) => setTeamName(event.target.value)} placeholder="Ex. PinStudio" style={input} /></label>
            <label style={label}>E-mail du propriétaire<input required type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} placeholder="personne@entreprise.ch" style={input} /></label>
            {selectedCreationPlan ? <div aria-live="polite" style={{ padding: 11, background: c.sand, border: `1px solid ${line(.24)}`, borderRadius: 9 }}><strong style={{ display: "block" }}>{creationSeatCount} siège{creationSeatCount > 1 ? "s" : ""} sélectionné{creationSeatCount > 1 ? "s" : ""}</strong><small style={{ ...small, marginTop: 3 }}>{complimentary ? "Accès immédiat, sans paiement." : creationRequiresPayment ? `${creationTotal} par mois au total. L'équipe sera créée après paiement.` : "Accès immédiat, sans paiement."}</small></div> : null}
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, color: c.ink, fontSize: 13, cursor: "pointer" }}>
              <Interrupteur actif={complimentary} onChange={setComplimentary} libelle="Offre administrateur" largeur={36} hauteur={21} />
              <span><strong>Offre administrateur</strong><small style={{ ...small, marginTop: 1 }}>Active les sièges sans paiement Stripe.</small></span>
            </label>
            <HButton type="submit" disabled={busy || creationSeatCount === 0 || !teamName.trim() || !ownerEmail.trim()} style={{ ...button, background: c.accentDeep, color: c.card, opacity: busy || creationSeatCount === 0 || !teamName.trim() || !ownerEmail.trim() ? .55 : 1 }}>{busy ? "Préparation…" : complimentary ? "Créer et offrir l'équipe" : creationRequiresPayment ? "Préparer le paiement" : "Créer l'équipe"}</HButton>
          </form>
        </section>

        <section style={card}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ ...heading, marginBottom: 0, flex: 1 }}>Équipes</h2>
            <span style={{ color: c.faint, fontFamily: f.mono, fontSize: 12 }}>{loading ? "…" : teams.length}</span>
          </div>
          <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void loadTeams(search)} placeholder="Nom ou propriétaire" aria-label="Rechercher une équipe" style={{ ...input, width: "100%", boxSizing: "border-box" }} />
          <div style={{ display: "grid", gap: 7, marginTop: 12 }}>
            {teams.map((team) => <button key={team.id} type="button" onClick={() => void loadTeam(team.id)} aria-pressed={team.id === selectedId} style={{ textAlign: "left", padding: 11, background: team.id === selectedId ? c.blush : c.sand, border: `1px solid ${c.edge}`, borderRadius: 9, cursor: "pointer", color: c.ink }}><strong>{team.name}</strong><span style={{ display: "block", marginTop: 2, color: c.muted, fontSize: 12 }}>{team.owner.name ?? team.owner.email} · {team.usedSeats}/{team.seats} sièges</span></button>)}
            {!loading && teams.length === 0 ? <p style={hint}>Aucune équipe ne correspond à cette recherche.</p> : null}
          </div>
        </section>
      </div>

      <section style={card}>
        {!selected ? <p style={hint}>Sélectionnez une équipe pour voir ses membres, sièges, invitations et connaissances.</p> : <>
          <header style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap", paddingBottom: 16, borderBottom: `1px solid ${line(.2)}` }}>
            <div style={{ flex: 1 }}><h2 style={{ ...heading, marginBottom: 3 }}>{selected.name}</h2><p style={hint}>Propriétaire : {selected.owner.name ?? selected.owner.email} · {selected.owner.email}</p></div>
            <span style={{ ...badge, background: selected.billing?.status === "active" ? c.greenBg : c.blush }}>{complimentaryTeam ? "Offre administrateur" : `Facturation : ${billingLabel(selected.billing?.status)}`}</span>
            {!teamBillingGrantsAccess(selected.billing?.status) && selected.seats.some((seat) => seat.plan.priceMonthlyCents > 0) ? <HButton onClick={() => void preparePayment()} disabled={busy} style={{ ...button, background: c.accentDeep, color: c.card }}>{busy ? "Préparation…" : "Créer le lien de paiement"}</HButton> : null}
            {!teamBillingGrantsAccess(selected.billing?.status) && !selected.billing?.stripeSubscriptionId ? <HButton disabled={busy} onClick={() => window.confirm("Confirmer que cette équipe est payée et activer ses sièges sans paiement Stripe ?") && void action({ action: "billing.mark_paid" })} style={{ ...button, background: c.greenBg }}>Marquer comme payée</HButton> : null}
            <HButton onClick={() => void rename()} disabled={busy} style={button}>Renommer</HButton>
            <HButton onClick={() => void deleteTeam()} disabled={busy} style={{ ...button, color: c.red }}>Supprimer</HButton>
          </header>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, margin: "16px 0" }}>
            <Metric label="Membres" value={selected.members.length} /><Metric label="Sièges" value={selected.seats.length} /><Metric label="Disponibles" value={freeSeats.length} /><Metric label="Documents" value={selected.knowledgeDocuments.length} />
          </div>
          <SeatPurchaseForm
            plans={teamPlans}
            busy={busy}
            admin={!selected.billing?.stripeSubscriptionId}
            onPurchase={(seats, complimentarySeats) => action({
              action: "seat.add_many",
              seats,
              complimentary: complimentarySeats,
            })}
          />
          <div style={{ display: "grid", gap: 18 }}>
            <section><h3 style={subheading}>Membres</h3><div style={list}>{selected.members.map((member) => <div key={member.userId} style={row}><span style={{ flex: 1 }}><strong>{member.user.name ?? member.user.email}</strong><small style={small}>{member.user.email}{member.user.blocked ? " · compte suspendu" : ""}</small></span><span style={badge}>{roleLabel(member.role)}</span>{member.role !== "OWNER" ? <><select value={member.role} disabled={busy} onChange={(event) => void action({ action: "member.role", userId: member.userId, role: event.target.value })} style={input}><option value="MEMBER">Membre</option><option value="ADMIN">Admin</option></select><HButton disabled={busy} onClick={() => window.confirm(`Retirer ${member.user.email} de l'équipe ?`) && void action({ action: "member.remove", userId: member.userId })} style={{ ...button, color: c.red }}>Retirer</HButton></> : null}</div>)}</div></section>
            <section>
              <h3 style={subheading}>Inviter un membre</h3>
              <p style={{ ...hint, marginBottom: 9 }}>Choisissez son rôle et, si besoin, le siège qu&apos;il recevra en acceptant.</p>
              <form onSubmit={(event) => { event.preventDefault(); void action({ action: "invitation.create", email: memberEmail, role: memberRole, seatId: memberSeatId || null }).then((ok) => ok && setMemberEmail("")); }} style={{ display: "grid", gridTemplateColumns: "minmax(180px, 1fr) auto auto auto", gap: 8 }} className="admin-team-form">
                <input aria-label="E-mail du membre" required type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="collegue@entreprise.ch" style={input}/>
                <select aria-label="Rôle du membre" value={memberRole} onChange={(event) => setMemberRole(event.target.value as "ADMIN" | "MEMBER")} style={input}><option value="MEMBER">Membre</option><option value="ADMIN">Admin</option></select>
                <select aria-label="Siège attribué" value={memberSeatId} onChange={(event) => setMemberSeatId(event.target.value)} style={input}><option value="">Sans siège</option>{freeSeats.map((seat) => <option key={seat.id} value={seat.id}>{seat.plan.name}</option>)}</select>
                <HButton type="submit" disabled={busy || !memberEmail.trim()} style={{ ...button, background: c.accentDeep, color: c.card }}>Inviter</HButton>
              </form>
              {selected.invitations.length ? <div style={{ ...list, marginTop: 10 }}>{selected.invitations.map((invitation) => <div key={invitation.id} style={row}><span style={{ flex: 1 }}><strong>{invitation.email}</strong><small style={small}>{roleLabel(invitation.role)} · {invitation.status.toLowerCase()} · expire le {formatDate(invitation.expiresAt)}</small></span>{invitation.status === "PENDING" ? <HButton disabled={busy} onClick={() => void action({ action: "invitation.revoke", invitationId: invitation.id })} style={{ ...button, color: c.red }}>Annuler</HButton> : null}</div>)}</div> : <p style={{ ...hint, marginTop: 10 }}>Aucune invitation en attente.</p>}
            </section>
            <section><h3 style={subheading}>Sièges</h3><div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 9 }}><select value={newSeatPlanId} onChange={(event) => setNewSeatPlanId(event.target.value)} style={input}>{teamPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}{plan.organizationId ? " (sur mesure)" : ""}</option>)}</select><HButton disabled={busy || !newSeatPlanId} onClick={() => void action({ action: "seat.add", planId: newSeatPlanId, quantity: 1 })} style={button}>Ajouter un siège</HButton></div><div style={list}>{selected.seats.map((seat) => <div key={seat.id} style={row}><span style={{ flex: 1 }}><strong>{seat.plan.name}</strong><small style={small}>{seat.user ? `${seat.user.name ?? seat.user.email} · ${seat.user.email}` : reservedSeatIds.has(seat.id) ? "Réservé par une invitation" : "Disponible"}</small></span>{seat.userId ? <HButton disabled={busy} onClick={() => void action({ action: "seat.unassign", seatId: seat.id })} style={button}>Libérer</HButton> : reservedSeatIds.has(seat.id) ? null : <><select defaultValue="" disabled={busy} onChange={(event) => event.target.value && void action({ action: "seat.assign", seatId: seat.id, userId: event.target.value })} style={input}><option value="">Attribuer à…</option>{assignableMembers.map((member) => <option key={member.userId} value={member.userId}>{member.user.name ?? member.user.email}</option>)}</select><HButton disabled={busy} onClick={() => window.confirm("Supprimer ce siège disponible ?") && void action({ action: "seat.remove", seatId: seat.id })} style={{ ...button, color: c.red }}>Supprimer</HButton></>}</div>)}</div></section>
            <section>
              <h3 style={subheading}>Connaissances de l&apos;équipe</h3>
              <p style={{ ...hint, marginBottom: 9 }}>Ajoutez les guides et procédures que PinAI pourra consulter pour cette équipe.</p>
              <form onSubmit={uploadKnowledge} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 9 }}>
                <input aria-label="Document à ajouter" name="file" type="file" required accept=".pdf,.docx,.txt,.md,.csv,.json" style={{ ...input, maxWidth: "100%" }}/>
                <HButton type="submit" disabled={busy} style={{ ...button, background: c.accentDeep, color: c.card }}>{busy ? "Ajout…" : "Ajouter un document"}</HButton>
              </form>
              <div style={list}>{selected.knowledgeDocuments.map((document) => <div key={document.id} style={row}><span style={{ flex: 1 }}><strong>{document.name}</strong><small style={small}>{document.mimeType || "Fichier"} · {knowledgeStatusLabel(document.status)} · {document._count.chunks} extraits</small></span><HButton disabled={busy} onClick={() => window.confirm(`Supprimer « ${document.name} » ?`) && void action({ action: "knowledge.delete", documentId: document.id })} style={{ ...button, color: c.red }}>Supprimer</HButton></div>)}{selected.knowledgeDocuments.length === 0 ? <div style={{ padding: 14 }}><strong>Aucun document pour l&apos;instant</strong><p style={{ ...hint, marginTop: 4 }}>Ajoutez un guide, une procédure ou une FAQ pour enrichir les réponses de l&apos;équipe.</p></div> : null}</div>
            </section>
            <section><h3 style={subheading}>Dernières actions</h3><div style={list}>{selected.auditEvents.map((event) => <div key={event.id} style={row}><span style={{ flex: 1 }}>{event.action.replaceAll("_", ".")}</span><small style={small}>{event.actor?.name ?? event.actor?.email ?? "Système"} · {formatDate(event.createdAt)}</small></div>)}{selected.auditEvents.length === 0 ? <p style={hint}>Aucune action enregistrée.</p> : null}</div></section>
          </div>
        </>}
      </section>
    </div></>
  );
}

function Metric({ label, value }: { label: string; value: number }) { return <div style={{ padding: 11, background: c.sand, border: `1px solid ${line(.3)}`, borderRadius: 9 }}><small style={{ color: c.faint }}>{label}</small><strong style={{ display: "block", fontFamily: f.titre, fontSize: 27 }}>{value}</strong></div>; }
function billingLabel(status: string | undefined) { return status === "active" ? "active" : status === "trialing" ? "essai" : status === "past_due" ? "paiement en retard" : status === "canceled" ? "annulée" : "à finaliser"; }
function roleLabel(role: string) { return role === "OWNER" ? "Propriétaire" : role === "ADMIN" ? "Admin" : "Membre"; }
function formatDate(date: string) { return new Intl.DateTimeFormat("fr-CH", { dateStyle: "medium" }).format(new Date(date)); }
function formatMoney(cents: number, currency: string) { try { return new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(cents / 100); } catch { return `${(cents / 100).toFixed(2)} ${currency}`; } }
function knowledgeStatusLabel(status: string) { return status === "READY" ? "Prêt" : status === "PROCESSING" || status === "PENDING" ? "Préparation en cours" : status === "FAILED" ? "Échec de la préparation" : "À vérifier"; }
function adminActionSuccess(action: unknown) {
  if (action === "billing.mark_paid") return "Équipe marquée comme payée et immédiatement active.";
  if (action === "seat.add_many") return "Les sièges ont été ajoutés.";
  if (action === "invitation.create") return "Invitation créée. Le siège choisi est réservé jusqu'à son acceptation.";
  if (action === "invitation.revoke") return "Invitation annulée. Le siège est de nouveau disponible.";
  if (action === "seat.add") return "Siège ajouté.";
  if (action === "seat.remove") return "Siège supprimé.";
  if (action === "seat.assign") return "Siège attribué.";
  if (action === "seat.unassign") return "Siège libéré et disponible.";
  if (action === "member.remove") return "Membre retiré. Son siège personnel n'a pas été transféré.";
  if (action === "member.role") return "Rôle mis à jour.";
  if (action === "knowledge.delete") return "Document supprimé des connaissances de l'équipe.";
  return "Modification enregistrée.";
}
const card = { padding: 20, background: c.card, border: `1px solid ${c.edge}`, borderRadius: 16 };
const heading = { margin: "0 0 8px", fontFamily: f.titre, fontSize: 27, fontWeight: 500 };
const subheading = { margin: "0 0 8px", fontFamily: f.titre, fontSize: 21, fontWeight: 500 };
const hint = { margin: 0, color: c.muted, fontSize: 13.5 };
const label = { display: "grid", gap: 5, color: c.muted, fontSize: 12.5, fontWeight: 600 };
const list = { display: "grid", background: c.paper, border: `1px solid ${line(.25)}`, borderRadius: 10, overflow: "hidden" };
const row = { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const, padding: "9px 11px", borderTop: `1px solid ${line(.16)}` };
const small = { display: "block", marginTop: 2, color: c.muted, fontSize: 12 };
const badge = { display: "inline-block", padding: "3px 7px", border: `1px solid ${line(.4)}`, borderRadius: 99, fontSize: 11.5, whiteSpace: "nowrap" as const };
