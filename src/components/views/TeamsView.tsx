"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { HButton, HLink } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

type Plan = { id: string; name: string; price: string; priceMonthlyCents: number; currency: string; purchasable: boolean };
type TeamSummary = { id: string; name: string; role: "OWNER" | "ADMIN" | "MEMBER"; members: number; seats: number; usedSeats: number };

export function TeamsView({ plans, authenticated, organizations }: { plans: Plan[]; authenticated: boolean; organizations: TeamSummary[] }) {
  const paidPlans = plans.filter((plan) => plan.priceMonthlyCents > 0 && plan.purchasable);
  const [planId, setPlanId] = useState(paidPlans[0]?.id ?? plans[0]?.id ?? "");
  const [quantity, setQuantity] = useState(3);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const selected = useMemo(() => plans.find((plan) => plan.id === planId) ?? null, [plans, planId]);
  const total = selected ? new Intl.NumberFormat("fr-CH", { style: "currency", currency: selected.currency }).format((selected.priceMonthlyCents * quantity) / 100) : "—";
  async function start() {
    if (!authenticated) { router.push("/connexion?mode=signup&next=/teams"); return; }
    if (!name.trim() || !selected) { setError("Donnez un nom à votre équipe et choisissez un forfait."); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/organizations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, seats: [{ planId: selected.id, quantity }] }) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.url) throw new Error(body?.error ?? "La création de l'équipe a échoué.");
      window.location.assign(body.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "PinAI n'a pas pu créer l'équipe. Réessayez dans un instant.");
      setBusy(false);
    }
  }
  return (
    <main>
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "80px 40px 68px", display: "grid", gridTemplateColumns: "1.05fr .95fr", gap: 64, alignItems: "center" }} className="teams-hero">
        <div>
          <span style={{ display: "inline-block", padding: "6px 11px", border: `1.5px solid ${c.ink}`, borderRadius: 99, background: c.blush, fontFamily: f.mono, fontSize: 12 }}>PINAI POUR LES ÉQUIPES</span>
          <h1 style={{ margin: "22px 0 16px", fontFamily: f.serif, fontWeight: 500, fontSize: 62, lineHeight: 1.03, letterSpacing: "-.03em", textWrap: "balance" }}>Une IA qui connaît votre équipe.</h1>
          <p style={{ margin: 0, maxWidth: "48ch", fontSize: 18, color: c.muted }}>Centralisez les connaissances utiles, attribuez des sièges à vos collègues et gardez une facturation simple. Chaque siège est un abonnement PinAI complet, au même prix que pour un compte individuel.</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 32 }} className="teams-benefits">
            {[['Connaissances partagées', 'Vos procédures et documents restent dans votre équipe.'], ['Sièges réattribuables', 'Un départ ne fait jamais disparaître les données personnelles.'], ['Quota individuel', 'Chaque membre garde sa propre enveloppe PinAI.'], ['Administration claire', 'Membres, invitations et facturation depuis un même espace.']].map(([title, body]) => <div key={title} style={{ padding: "14px 0", borderTop: `1.5px solid ${line(.25)}` }}><strong style={{ fontFamily: f.serif, fontWeight: 500, fontSize: 18 }}>{title}</strong><p style={{ margin: "4px 0 0", color: c.muted, fontSize: 14 }}>{body}</p></div>)}
          </div>
        </div>
        <form id="creer-equipe" onSubmit={(event) => { event.preventDefault(); void start(); }} style={{ padding: 26, background: c.card, border: `2px solid ${c.ink}`, borderRadius: 18, boxShadow: `6px 6px 0 ${c.ink}` }}>
          <span style={{ fontFamily: f.mono, fontSize: 12, color: c.faint }}>CONFIGURER VOTRE ÉQUIPE</span>
          <h2 style={{ margin: "10px 0 20px", fontFamily: f.serif, fontWeight: 500, fontSize: 31 }}>1 siège = 1 abonnement PinAI</h2>
          <label style={{ display: "grid", gap: 6, marginBottom: 14, fontSize: 13, fontWeight: 600 }}>Nom de l&apos;équipe<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. PinStudio" style={field} /></label>
          <label style={{ display: "grid", gap: 6, marginBottom: 14, fontSize: 13, fontWeight: 600 }}>Forfait<select value={planId} onChange={(event) => setPlanId(event.target.value)} style={field}>{plans.map((plan) => <option key={plan.id} value={plan.id} disabled={!plan.purchasable && plan.priceMonthlyCents > 0}>{plan.name} — {plan.price}/ mois</option>)}</select></label>
          <label style={{ display: "grid", gap: 6, marginBottom: 20, fontSize: 13, fontWeight: 600 }}>Nombre de sièges<input type="number" min={1} max={100} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} style={field} /></label>
          <div style={{ padding: "15px 0", borderTop: `1.5px solid ${line(.25)}`, borderBottom: `1.5px solid ${line(.25)}`, display: "flex", justifyContent: "space-between", gap: 14 }}><span><strong>{selected?.name ?? "Forfait"}</strong><br /><small style={{ color: c.muted }}>{quantity} sièges · {selected?.price ?? ""} / siège / mois</small></span><strong style={{ fontSize: 20 }}>{total}<small style={{ display: "block", fontSize: 11, fontWeight: 400, color: c.faint, textAlign: "right" }}> / mois</small></strong></div>
          {error ? <p style={{ margin: "14px 0 0", color: c.red, fontSize: 13 }}>{error}</p> : null}
          <HButton type="submit" disabled={busy || !selected} style={{ width: "100%", marginTop: 20, padding: "13px 16px", background: c.accent, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 10, boxShadow: `3px 3px 0 ${c.ink}`, fontWeight: 700, cursor: "pointer" }}>{busy ? "Préparation…" : authenticated ? "Créer et continuer" : "Commencer avec PinAI"}</HButton>
          <p style={{ margin: "10px 0 0", color: c.faint, fontSize: 12, textAlign: "center" }}>{authenticated ? "Vous inviterez les membres juste après la création." : "La création du compte ne prend qu'un instant."}</p>
        </form>
      </section>
      {authenticated ? <section style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 64px" }} className="teams-list"><div style={{ padding: 24, background: c.card, border: `2px solid ${c.ink}`, borderRadius: 16 }}><span style={{ fontFamily: f.mono, fontSize: 12, color: c.faint }}>VOS ÉQUIPES</span><h2 style={{ margin: "8px 0 18px", fontFamily: f.serif, fontSize: 31, fontWeight: 500 }}>Retrouvez vos espaces</h2>{organizations.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>{organizations.map((organization) => <HLink key={organization.id} href={`/teams/${organization.id}`} style={{ display: "block", padding: 16, background: c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 10 }}><strong style={{ display: "block", fontSize: 17 }}>{organization.name}</strong><span style={{ display: "block", marginTop: 5, color: c.muted, fontSize: 13 }}>{organization.members} membre{organization.members > 1 ? "s" : ""} · {organization.usedSeats}/{organization.seats} sièges utilisés</span><span style={{ display: "block", marginTop: 10, fontWeight: 700 }}>Ouvrir l&apos;équipe →</span></HLink>)}</div> : <p style={{ margin: 0, color: c.muted }}>Vous n&apos;avez encore aucune équipe. Utilisez le configurateur ci-dessus pour créer la première.</p>}</div></section> : null}
      <section style={{ borderTop: `2px solid ${c.ink}`, background: c.sand }}><div style={{ maxWidth: 1120, margin: "0 auto", padding: "56px 40px", display: "flex", justifyContent: "space-between", gap: 32, flexWrap: "wrap" }}><div><h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 37 }}>Connaissances sans compromis sur la confidentialité.</h2><p style={{ color: c.muted, maxWidth: "58ch" }}>PinAI recherche uniquement les passages pertinents avant de répondre. Vos documents ne sont jamais copiés en entier dans une conversation, ni rendus accessibles aux membres d&apos;une autre équipe.</p></div><HLink href="/documentation" style={{ alignSelf: "center", padding: "10px 14px", border: `1.5px solid ${c.ink}`, borderRadius: 9, fontWeight: 600 }}>Découvrir la documentation →</HLink></div></section>
    </main>
  );
}
const field = { width: "100%", boxSizing: "border-box" as const, padding: "10px 11px", background: c.paper, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 8, font: "inherit" };
