"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SeatPurchaseForm } from "@/components/teams/SeatPurchaseForm";
import { useLocale, useTextes } from "@/components/ui/Langue";
import { T_TABLEAU_EQUIPE } from "@/lib/textes/equipes";
import { teamBillingGrantsAccess } from "@/lib/organization-billing-rules";
import { FUSEAU } from "@/lib/dates";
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

/**
 * Les onglets vivent dans l'URL (`?onglet=membres`) et non dans un `useState`.
 * Avec un état local, l'adresse ne changeait jamais : impossible d'envoyer un
 * lien vers « Membres », le bouton Retour du navigateur quittait la page, et
 * un rechargement ramenait toujours sur la vue d'ensemble.
 *
 * Les valeurs sont en français parce qu'elles sont visibles par l'utilisateur ;
 * les clés internes restent en anglais comme le reste du fichier. Les adresses
 * ne changent pas avec la langue : un lien envoyé à un collègue anglophone
 * doit ouvrir le même onglet.
 */
const ONGLETS: { cle: Tab; slug: string }[] = [
  { cle: "overview", slug: "vue-d-ensemble" },
  { cle: "members", slug: "membres" },
  { cle: "seats", slug: "sieges" },
  { cle: "knowledge", slug: "connaissances" },
  { cle: "billing", slug: "facturation" },
  { cle: "settings", slug: "parametres" },
];

type Textes = (typeof T_TABLEAU_EQUIPE)["fr"];

const slugDeLOnglet = (cle: Tab) =>
  ONGLETS.find((onglet) => onglet.cle === cle)?.slug ?? "vue-d-ensemble";

function TeamNextSteps({ organization, billingActive, setTab }: {
  organization: Dashboard["organization"];
  billingActive: boolean;
  setTab: (tab: Tab) => void;
}) {
  const t = useTextes(T_TABLEAU_EQUIPE).etapes;
  const availableSeats = unreservedSeats(organization).length;
  const needsMembers = availableSeats > 0 && organization.members.length <= 1;
  const needsKnowledge = organization.knowledgeDocuments.length === 0;
  const next = !billingActive
    ? { title: t.activationTitre, text: t.activationTexte, tab: "billing" as Tab, action: t.activationAction }
    : needsMembers
      ? { title: t.inviterTitre, text: t.inviterTexte(availableSeats), tab: "members" as Tab, action: t.inviterAction }
      : needsKnowledge
        ? { title: t.connaissancesTitre, text: t.connaissancesTexte, tab: "knowledge" as Tab, action: t.connaissancesAction }
        : { title: t.pretTitre, text: t.pretTexte, tab: "members" as Tab, action: t.pretAction };

  return <section style={{ ...card, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, flexWrap: "wrap", background: billingActive ? c.greenBg : c.blush }}><div><small style={eyebrow}>{t.prochaine}</small><h2 style={{ ...heading, margin: "5px 0" }}>{next.title}</h2><p style={{ margin: 0, color: c.muted, maxWidth: "62ch" }}>{next.text}</p></div><button type="button" onClick={() => setTab(next.tab)} style={button}>{next.action} →</button></section>;
}

export function TeamDashboard({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTextes(T_TABLEAU_EQUIPE);
  const [data, setData] = useState<Dashboard | null>(null);
  const tab: Tab =
    ONGLETS.find((onglet) => onglet.slug === searchParams.get("onglet"))?.cle ??
    "overview";
  /** Navigation interne aux onglets : remplace l'entrée d'historique courante. */
  const setTab = (cible: Tab) =>
    router.replace(`?onglet=${slugDeLOnglet(cible)}`, { scroll: false });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    try {
      const res = await fetch(`/api/organizations/${organizationId}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? t.erreurs.chargementReessayer);
      setData(body);
    } catch (cause) {
      // Sur une coupure réseau, `cause.message` vaut « Failed to fetch » :
      // un message technique en anglais sur une interface française. On le
      // journalise et on affiche une phrase rédigée.
      console.error("equipe: chargement", cause);
      setError(t.erreurs.chargementConnexion);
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
      // Le message du serveur est rédigé pour l'utilisateur : on le garde.
      // C'est seulement l'absence de réponse qu'il faut traduire nous-mêmes.
      if (!res.ok) { setError(body?.error ?? t.erreurs.actionReessayer); return false; }
      if (typeof body?.url === "string") {
        window.location.assign(body.url);
        return true;
      }
      await refresh();
      setNotice(t.enregistre);
      return true;
    } catch (cause) {
      console.error("equipe: action", cause);
      setError(t.erreurs.actionConnexion);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function openBilling(path: string) {
    if (path === "/api/billing/portal" && data && !data.organization.billing?.stripeSubscriptionId) {
      setTab("seats");
      setNotice(t.choisirPlaces);
      return;
    }
    setBusy(true); setError(null);
    try {
      const res = await fetch(path, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.url) throw new Error(body?.error ?? t.erreurs.facturation);
      window.location.assign(body.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.erreurs.facturation);
      setBusy(false);
    }
  }
  /**
   * Annule une invitation en attente.
   *
   * Contrat : `DELETE /api/organizations/{id}/invitations/{invitationId}`
   * répond 204 sans corps — il n'y a donc rien à lire en cas de succès, et
   * `res.json()` échouerait. 403 si l'on n'est pas au moins ADMIN, 404 si
   * l'invitation n'appartient pas à cette équipe (déjà annulée, ou acceptée
   * entre-temps par le destinataire).
   */
  async function revoquerInvitation(invitationId: string, email: string) {
    if (busy) return;
    if (!window.confirm(t.confirmerAnnulation(email))) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/organizations/${organizationId}/invitations/${invitationId}`, { method: "DELETE" });
      if (res.status === 204) {
        await refresh();
        setNotice(t.invitationAnnulee);
        return;
      }
      if (res.status === 403) {
        setError(t.erreurs.invitationDroits);
        return;
      }
      if (res.status === 404) {
        // Elle a disparu entre l'affichage et le clic : rafraîchir suffit à
        // remettre la liste d'accord avec le serveur.
        await refresh();
        setError(t.erreurs.invitationDisparue);
        return;
      }
      setError(t.erreurs.invitationReessayer);
    } catch (cause) {
      console.error("equipe: annulation d'invitation", cause);
      setError(t.erreurs.invitationConnexion);
    } finally {
      setBusy(false);
    }
  }
  async function deleteTeam() {
    if (!window.confirm(t.confirmerSuppression)) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/organizations/${organizationId}`, { method: "DELETE" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? t.erreurs.suppression);
      router.replace("/teams");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.erreurs.suppression);
      setBusy(false);
    }
  }
  /**
   * Sortir de son propre chef.
   *
   * Symétrique de `deleteTeam`, et réservée à qui n'est pas propriétaire :
   * rejoindre une équipe ne devait pas être réversible d'un seul côté.
   */
  async function leaveTeam() {
    if (!window.confirm(t.confirmerSortie)) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const res = await fetch(`/api/organizations/${organizationId}/leave`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? t.erreurs.sortie);
      router.replace("/teams");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.erreurs.sortie);
      setBusy(false);
    }
  }
  if (!data) return <main className="team-dashboard-shell" style={shell}><p style={{ color: c.muted }}>{error ?? t.chargement}</p></main>;
  const { organization, membership } = data;
  const canManage = membership.role !== "MEMBER";
  // Acheter ou supprimer un siège engage la carte du propriétaire : l'API
  // réserve donc `add` / `add_many` / `remove` à l'OWNER. `assign` et
  // `unassign` restent ouverts à l'ADMIN. Sans ce partage ici, un ADMIN voyait
  // les boutons et récoltait un 403.
  const isOwner = membership.role === "OWNER";
  const billingActive = organization.seats.some((seat) => seat.billingSource === "MANUAL")
    || teamBillingGrantsAccess(organization.billing?.status);
  const byPlan = new Map<string, typeof organization.seats>();
  for (const seat of organization.seats) byPlan.set(seat.plan.id, [...(byPlan.get(seat.plan.id) ?? []), seat]);
  return <main className="team-dashboard-shell" style={shell}>
    <header style={{ display: "flex", justifyContent: "space-between", gap: 20, alignItems: "flex-start", flexWrap: "wrap", paddingBottom: 24, borderBottom: `1px solid ${c.edge}` }}><div><Link href="/teams" style={{ fontSize: 13, color: c.muted }}>{t.toutes}</Link><h1 style={{ margin: "8px 0 4px", fontFamily: f.titre, fontSize: 44, fontWeight: 500 }}>{organization.name}</h1><p style={{ margin: 0, color: c.muted }}>{t.espace}</p></div><span style={{ padding: "7px 10px", border: `1px solid ${c.edge}`, borderRadius: 99, background: billingActive ? c.greenBg : c.blush, fontFamily: f.mono, fontSize: 12 }}>{billingActive ? t.accesActif : t.paiementAFinaliser}</span></header>
    {/* Des liens, pas des boutons : chaque onglet a désormais sa propre
        adresse, donc il se partage et le Retour du navigateur y revient.
        `aria-current` dit lequel est actif — la couleur ne le disait qu'à
        ceux qui la voient. */}
    <nav aria-label={t.sections} className="team-tabs" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "20px 0" }}>{ONGLETS.map(({ cle, slug }) => <Link key={cle} href={`?onglet=${slug}`} replace scroll={false} aria-current={tab === cle ? "page" : undefined} style={{ padding: "8px 11px", background: tab === cle ? c.blush : c.card, border: `1px solid ${c.edge}`, borderRadius: 8, font: "inherit", fontSize: 13, fontWeight: tab === cle ? 700 : 500, color: c.ink }}>{t.onglets[cle]}</Link>)}</nav>
    {error ? <p role="alert" style={{ padding: "10px 12px", background: c.redBg, color: c.red, borderRadius: 8 }}>{error}</p> : null}
    {notice ? <p role="status" style={{ padding: "10px 12px", background: c.greenBg, color: c.ink, borderRadius: 8 }}>{notice}</p> : null}
    {tab === "overview" ? <><TeamNextSteps organization={organization} billingActive={billingActive} setTab={setTab} /><Overview organization={organization} byPlan={byPlan} /></> : null}
    {tab === "members" ? <Members organization={organization} canManage={canManage} busy={busy} action={action} revoquerInvitation={revoquerInvitation} /> : null}
    {tab === "seats" ? <>
      {isOwner ? <SeatPurchaseForm
        plans={data.plans}
        busy={busy}
        onPurchase={(seats) => action(
          `/api/organizations/${organization.id}/seats`,
          { action: "add_many", seats },
        )}
      /> : null}
      <Seats organization={organization} plans={data.plans} canManage={canManage} isOwner={isOwner} busy={busy} action={action} />
    </> : null}
    {tab === "knowledge" ? <Knowledge organization={organization} canManage={canManage} busy={busy} refresh={refresh} setBusy={setBusy} setError={setError} /> : null}
    {tab === "billing" ? <section style={card}><h2 style={heading}>{t.facturation.titre}</h2><p>{t.facturation.texte}</p><p style={{ color: c.muted }}>{t.facturation.etat(billingStatusLabel(t.facturation.statuts, organization.billing?.status))}</p>{membership.role === "OWNER" ? <button disabled={busy} onClick={() => void openBilling(billingActive ? "/api/billing/portal" : `/api/organizations/${organization.id}/billing/checkout`)} style={button}>{busy ? t.facturation.ouverture : billingActive ? organization.billing?.stripeSubscriptionId ? t.facturation.gerer : t.facturation.acheter : t.facturation.finaliser}</button> : null}</section> : null}
    {tab === "settings" ? <Settings organization={organization} owner={membership.role === "OWNER"} busy={busy} refresh={refresh} setError={setError} onDelete={deleteTeam} onLeave={leaveTeam} /> : null}
  </main>;
}
function Overview({ organization, byPlan }: { organization: Dashboard["organization"]; byPlan: Map<string, Dashboard["organization"]["seats"]> }) { const t = useTextes(T_TABLEAU_EQUIPE).vue; return <section style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16 }} className="team-overview-grid"><article style={card}><small style={eyebrow}>{t.membres}</small><strong style={number}>{organization.members.length}</strong><span style={{ color: c.muted }}>{t.personnes}</span></article><article style={card}><small style={eyebrow}>{t.invitations}</small><strong style={number}>{organization.invitations.length}</strong><span style={{ color: c.muted }}>{t.enAttente}</span></article><article style={card}><small style={eyebrow}>{t.connaissances}</small><strong style={number}>{organization.knowledgeDocuments.length}</strong><span style={{ color: c.muted }}>{t.documents}</span></article><article style={{ ...card, gridColumn: "1 / -1" }}><h2 style={heading}>{t.sieges}</h2><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>{[...byPlan.values()].map((seats) => <div key={seats[0].plan.id} style={{ padding: 14, background: c.sand, borderRadius: 10 }}><strong>{seats[0].plan.name}</strong><p style={{ margin: "4px 0 0", color: c.muted }}>{t.resume(seats.length, seats.filter((seat) => seat.userId).length, seats.filter((seat) => !seat.userId).length)}</p></div>)}</div></article></section> }
function Members({ organization, canManage, action, busy, revoquerInvitation }: { organization: Dashboard["organization"]; canManage: boolean; action: (path: string, payload: unknown) => Promise<boolean>; busy: boolean; revoquerInvitation: (invitationId: string, email: string) => Promise<void> }) {
  const { membres: t, sieges } = useTextes(T_TABLEAU_EQUIPE);
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [seatId, setSeatId] = useState("");
  const availableSeats = unreservedSeats(organization);
  // Le menu affichait « Lite » six fois de suite, rigoureusement identiques :
  // seul le `value` changeait. On numérote par forfait pour que chaque option
  // désigne quelque chose.
  const rangs = new Map<string, number>();
  const optionsSieges = availableSeats.map((seat) => {
    const rang = (rangs.get(seat.plan.id) ?? 0) + 1;
    rangs.set(seat.plan.id, rang);
    return { id: seat.id, label: sieges.etiquette(seat.plan.name, rang) };
  });
  async function invite(event: FormEvent) {
    event.preventDefault();
    if (await action(`/api/organizations/${organization.id}/invitations`, { email, role: "MEMBER", seatId: seatId || null })) {
      setEmail(""); setSeatId("");
    }
  }
  return <section style={card}><h2 style={heading}>{t.titre}</h2>{canManage ? <form onSubmit={invite} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
    {/* Ni `<label>` ni `aria-label` auparavant : un lecteur d'écran annonçait
        « zone de texte » et « liste déroulante », sans dire de quoi. */}
    <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required placeholder={t.emailPlaceholder} aria-label={t.emailLabel} style={input}/>
    <select value={seatId} onChange={(event) => setSeatId(event.target.value)} aria-label={t.siegeLabel} style={input}><option value="">{t.sansSiege}</option>{optionsSieges.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select>
    <button disabled={busy} style={button}>{t.inviter}</button></form> : null}<div style={{ display: "grid", gap: 8 }}>{organization.members.map((member) => { const nom = member.user.name ?? member.user.email; return <div key={member.userId} style={row}><span><strong>{nom}</strong><small style={sub}>{member.user.email}</small></span><span style={{ marginLeft: "auto" }}>{member.role === "OWNER" ? t.proprietaire : member.role === "ADMIN" ? t.admin : t.membre}</span>{canManage && member.role !== "OWNER" ? <><select value={member.role} disabled={busy} onChange={(event) => void action(`/api/organizations/${organization.id}/members`, { action: "role", userId: member.userId, role: event.target.value })} aria-label={t.role(nom)} style={{ ...input, width: "auto" }}><option value="MEMBER">{t.membre}</option><option value="ADMIN">{t.admin}</option></select><button disabled={busy} onClick={() => window.confirm(t.confirmerRetrait(member.user.email)) && void action(`/api/organizations/${organization.id}/members`, { action: "remove", userId: member.userId })} aria-label={t.retirerLabel(nom)} style={{ ...button, background: c.red }}>{t.retirer}</button></> : null}</div>; })}</div>{organization.invitations.length ? <><h3 style={{ marginTop: 24, fontFamily: f.titre, fontSize: 21, fontWeight: 500 }}>{t.enAttente}</h3><div style={{ display: "grid", gap: 8 }}>{organization.invitations.map((invitation) => <div key={invitation.id} style={row}><span><strong style={{ fontWeight: 500 }}>{invitation.email}</strong><small style={sub}>{t.expire(new Intl.DateTimeFormat(locale, { timeZone: FUSEAU, dateStyle: "medium" }).format(new Date(invitation.expiresAt)))}</small></span>{canManage ? <button disabled={busy} onClick={() => void revoquerInvitation(invitation.id, invitation.email)} aria-label={t.annulerLabel(invitation.email)} style={{ ...button, marginLeft: "auto", background: c.red }}>{t.annuler}</button> : null}</div>)}</div></> : null}</section>;
}
function Seats({ organization, plans, canManage, isOwner, action, busy }: { organization: Dashboard["organization"]; plans: Dashboard["plans"]; canManage: boolean; isOwner: boolean; action: (path: string, payload: unknown) => Promise<boolean>; busy: boolean }) {
  const t = useTextes(T_TABLEAU_EQUIPE).sieges;
  const [planId, setPlanId] = useState(organization.seats[0]?.plan.id ?? plans[0]?.id ?? "");
  const reserved = reservedSeatIds(organization);
  // Même numérotation que dans le menu d'invitation : plusieurs sièges d'un
  // même forfait sont autrement indiscernables dans la liste.
  const rangs = new Map<string, number>();
  const rangDuSiege = new Map<string, number>();
  for (const seat of organization.seats) {
    const rang = (rangs.get(seat.plan.id) ?? 0) + 1;
    rangs.set(seat.plan.id, rang);
    rangDuSiege.set(seat.id, rang);
  }
  return <section style={card}><h2 style={heading}>{t.titre}</h2>
    {/* Acheter un siège débite le moyen de paiement du propriétaire : l'API
        réserve `add` et `remove` à l'OWNER. Un ADMIN garde l'attribution. */}
    {isOwner ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}><select value={planId} onChange={(event) => setPlanId(event.target.value)} aria-label={t.forfaitLabel} style={input}>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select><button disabled={busy || !planId} onClick={() => void action(`/api/organizations/${organization.id}/seats`, { action: "add", planId, quantity: 1 })} style={button}>{t.ajouter}</button></div> : null}
    {canManage && !isOwner ? <p style={{ margin: "0 0 16px", color: c.muted, fontSize: 13.5 }}>{t.seulProprietaire}</p> : null}
    <div style={{ display: "grid", gap: 8 }}>{organization.seats.map((seat) => { const etiquette = t.etiquette(seat.plan.name, rangDuSiege.get(seat.id)); return <div key={seat.id} style={row}><span><strong>{etiquette}</strong><small style={sub}>{seat.user ? `${seat.user.name ?? seat.user.email} · ${seat.user.email}` : reserved.has(seat.id) ? t.reserve : t.disponible}</small></span>{canManage ? seat.userId ? <button disabled={busy} onClick={() => void action(`/api/organizations/${organization.id}/seats`, { action: "unassign", seatId: seat.id })} aria-label={t.libererLabel(etiquette)} style={button}>{t.liberer}</button> : reserved.has(seat.id) ? null : <><select defaultValue="" disabled={busy} onChange={(event) => event.target.value && void action(`/api/organizations/${organization.id}/seats`, { action: "assign", seatId: seat.id, userId: event.target.value })} aria-label={t.attribuerLabel(etiquette)} style={input}><option value="">{t.attribuerA}</option>{organization.members.filter((member) => !organization.seats.some((s) => s.userId === member.userId)).map((member) => <option key={member.userId} value={member.userId}>{member.user.name ?? member.user.email}</option>)}</select>{isOwner ? <button disabled={busy} onClick={() => window.confirm(t.confirmerSuppression(etiquette)) && void action(`/api/organizations/${organization.id}/seats`, { action: "remove", seatId: seat.id })} aria-label={t.supprimerLabel(etiquette)} style={{ ...button, background: c.red }}>{t.supprimer}</button> : null}</> : null}</div>; })}
      {/* Un propriétaire dont le paiement a échoué voyait une zone « Sièges »
          vide, sans rien qui explique pourquoi. */}
      {organization.seats.length === 0 ? <p style={{ margin: 0, color: c.muted }}>{t.aucun}{isOwner ? t.aucunProprietaire : t.aucunMembre}</p> : null}</div></section>;
}
function Knowledge({ organization, canManage, busy, refresh, setBusy, setError }: { organization: Dashboard["organization"]; canManage: boolean; busy: boolean; refresh: () => Promise<void>; setBusy: (value: boolean) => void; setError: (value: string | null) => void }) {
  const t = useTextes(T_TABLEAU_EQUIPE);
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/organizations/${organization.id}/knowledge`, { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? t.erreurs.import);
      formElement.reset(); await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t.erreurs.document);
    } finally {
      setBusy(false);
    }
  }
  async function remove(documentId: string) {
    if (!window.confirm(t.connaissances.confirmerSuppression)) return;
    setBusy(true); setError(null);
    const res = await fetch(`/api/organizations/${organization.id}/knowledge/${documentId}`, { method: "DELETE" });
    if (!res.ok) setError((await res.json().catch(() => null))?.error ?? t.erreurs.suppressionDocument);
    else await refresh();
    setBusy(false);
  }
  return <section style={card}><h2 style={heading}>{t.connaissances.titre}</h2><p style={{ color: c.muted }}>{t.connaissances.texte}</p>{canManage ? <form onSubmit={upload} style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "18px 0" }}><input name="file" type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" required style={input}/><button disabled={busy} style={button}>{busy ? t.connaissances.ajout : t.connaissances.ajouter}</button></form> : null}<div style={{ display: "grid", gap: 8 }}>{organization.knowledgeDocuments.map((document) => <div key={document.id} style={row}><span><strong>{document.name}</strong><small style={sub}>{t.connaissances.passages(document._count.chunks)}</small></span>{canManage ? <button disabled={busy} onClick={() => void remove(document.id)} style={{ ...button, background: c.red }}>{t.connaissances.supprimer}</button> : null}</div>)}{organization.knowledgeDocuments.length === 0 ? <p style={{ color: c.muted }}>{t.connaissances.aucun}</p> : null}</div></section>;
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

function Settings({ organization, owner, busy, refresh, setError, onDelete, onLeave }: { organization: Dashboard["organization"]; owner: boolean; busy: boolean; refresh: () => Promise<void>; setError: (value: string | null) => void; onDelete: () => Promise<void>; onLeave: () => Promise<void> }) { const t = useTextes(T_TABLEAU_EQUIPE); const [name, setName] = useState(organization.name);
  // `busy` vient du parent et n'était jamais posé par cette fonction : le
  // bouton « Enregistrer » n'était donc jamais désactivé pendant son propre
  // envoi. D'où un état local dédié.
  const [envoi, setEnvoi] = useState(false);
  async function save(event: FormEvent) { event.preventDefault(); if (envoi) return; setEnvoi(true); setError(null); try { const res = await fetch(`/api/organizations/${organization.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }); if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? t.erreurs.renommageReessayer); return; } await refresh(); } catch (cause) { console.error("equipe: renommage", cause); setError(t.erreurs.renommageConnexion); } finally { setEnvoi(false); } } return <section style={card}><h2 style={heading}>{t.reglages.titre}</h2><form onSubmit={save} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input disabled={!owner || busy || envoi} value={name} onChange={(event) => setName(event.target.value)} aria-label={t.reglages.nomLabel} style={input}/>{owner ? <button disabled={busy || envoi} style={button}>{envoi ? t.reglages.enregistrement : t.reglages.enregistrer}</button> : null}</form>{owner ? <section style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${line(.25)}` }}><h3 style={{ margin: 0, fontFamily: f.titre, fontSize: 21, color: c.red }}>{t.reglages.supprimerTitre}</h3><p style={{ color: c.muted }}>{t.reglages.supprimerTexte}</p><button type="button" disabled={busy} onClick={() => void onDelete()} style={{ ...button, background: c.red, color: c.card }}>{busy ? t.reglages.suppression : t.reglages.supprimer}</button></section> : <section style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${line(.25)}` }}><h3 style={{ margin: 0, fontFamily: f.titre, fontSize: 21 }}>{t.reglages.quitterTitre}</h3><p style={{ color: c.muted }}>{t.reglages.quitterTexte}</p><button type="button" disabled={busy} onClick={() => void onLeave()} style={{ ...button, background: c.red, color: c.card }}>{busy ? t.reglages.sortie : t.reglages.quitter}</button></section>}</section> }
const shell = { maxWidth: 1120, margin: "0 auto", padding: "48px 40px 80px", fontFamily: f.sans, color: c.ink };
const card = { padding: 20, background: c.card, border: `1px solid ${c.edge}`, borderRadius: 14 };
const heading = { margin: "0 0 12px", fontFamily: f.titre, fontSize: 28, fontWeight: 500 };
const number = { display: "block", margin: "8px 0", fontFamily: f.titre, fontSize: 40, fontWeight: 500 };
const eyebrow = { fontFamily: f.mono, fontSize: 11, color: c.faint, letterSpacing: ".08em" };
const input = { padding: "9px 10px", background: c.paper, color: c.ink, border: `1px solid ${c.edge}`, borderRadius: 8, font: "inherit" };
const button = { padding: "9px 11px", background: c.accentDeep, color: c.card, border: `1px solid ${c.edge}`, borderRadius: 8, font: "inherit", fontWeight: 700, cursor: "pointer" };
function billingStatusLabel(t: Textes["facturation"]["statuts"], status: string | undefined) { return status === "active" ? t.active : status === "trialing" ? t.trialing : status === "past_due" ? t.past_due : status === "canceled" ? t.canceled : t.defaut; }
const row = { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" as const, padding: "10px 0", borderTop: `1px solid ${line(.18)}` };
const sub = { display: "block", marginTop: 2, color: c.muted, fontSize: 12 };
