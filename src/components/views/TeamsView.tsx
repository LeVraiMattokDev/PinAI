"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HButton, HLink } from "@/components/ui/interactive";
import { SeatBundlePicker, selectedSeatBundle } from "@/components/teams/SeatBundlePicker";
import { c, f, line } from "@/lib/theme";

type Plan = { id: string; name: string; price: string; priceMonthlyCents: number; currency: string; purchasable: boolean };
type TeamSummary = { id: string; name: string; role: "OWNER" | "ADMIN" | "MEMBER"; members: number; seats: number; usedSeats: number };

export function TeamsView({ plans, authenticated, organizations }: { plans: Plan[]; authenticated: boolean; organizations: TeamSummary[] }) {
  const paidPlans = plans.filter((plan) => plan.priceMonthlyCents > 0 && plan.purchasable);
  const availablePlans = plans.filter((plan) => plan.purchasable || plan.priceMonthlyCents === 0);
  const [quantities, setQuantities] = useState<Record<string, number>>(() => ({
    [paidPlans[0]?.id ?? availablePlans[0]?.id ?? ""]: 3,
  }));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const router = useRouter();
  const requiresPayment = plans.some(
    (plan) => plan.priceMonthlyCents > 0 && (quantities[plan.id] ?? 0) > 0,
  );
  useEffect(() => {
    const payment = new URLSearchParams(window.location.search).get("paiement");
    if (payment === "annule") {
      const timer = window.setTimeout(
        () => setPaymentNotice("Le paiement a été annulé. Aucune équipe n'a été créée."),
        0,
      );
      return () => window.clearTimeout(timer);
    }
    if (payment !== "ok") return;
    const noticeTimer = window.setTimeout(
      () => setPaymentNotice("Paiement confirmé. Votre équipe est en cours de préparation."),
      0,
    );
    const timers = [700, 1800, 3500].map((delay) => window.setTimeout(() => router.refresh(), delay));
    return () => {
      window.clearTimeout(noticeTimer);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [router]);
  async function start() {
    if (!authenticated) { router.push("/connexion?mode=signup&next=/teams"); return; }
    if (!name.trim() || selectedSeatBundle(quantities).length === 0) { setError("Donnez un nom à votre équipe et choisissez au moins un siège."); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, seats: selectedSeatBundle(quantities) }),
      });
      const body = await res.json().catch(() => null);
      // Le message du serveur est déjà rédigé pour l'utilisateur : on le
      // garde. Seule l'absence de réponse doit être traduite ici.
      if (!res.ok || !body?.url) {
        setError(body?.error ?? "L'équipe n'a pas pu être créée. Réessayez dans un instant.");
        setBusy(false);
        return;
      }
      window.location.assign(body.url);
    } catch (cause) {
      // `cause.message` vaudrait « Failed to fetch » en cas de coupure réseau :
      // message technique en anglais sur une interface française.
      console.error("equipes: création", cause);
      setError("L'équipe n'a pas pu être créée. Vérifiez votre connexion et réessayez.");
      setBusy(false);
    }
  }
  return (
    <main>
      {paymentNotice ? <p role="status" style={{ maxWidth: 1120, margin: "24px auto 0", padding: "10px 14px", background: c.greenBg, border: `1.5px solid ${c.green}`, borderRadius: 9, color: c.ink }}>{paymentNotice}</p> : null}
      {authenticated ? <section style={{ maxWidth: 1120, margin: "0 auto", padding: "38px 40px 0" }} className="teams-list"><div style={{ padding: 24, background: c.card, border: `2px solid ${c.ink}`, borderRadius: 16 }}><div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 18, flexWrap: "wrap", marginBottom: 18 }}><div><span style={{ fontFamily: f.mono, fontSize: 13.5, color: c.faint }}>ESPACE ÉQUIPE</span><h1 style={{ margin: "7px 0 4px", fontFamily: f.serif, fontSize: 39, fontWeight: 500 }}>Mes équipes</h1><p style={{ margin: 0, color: c.muted }}>Accédez directement aux membres, sièges et connaissances de votre équipe.</p></div><HLink href="#creer-equipe" style={{ padding: "10px 13px", background: c.accentDeep, color: c.card, border: `1.5px solid ${c.ink}`, borderRadius: 9, fontWeight: 700 }}>Créer une équipe</HLink></div><TeamCards organizations={organizations} /></div></section> : null}
      <section style={{ maxWidth: 1120, margin: "0 auto", padding: "80px 40px 68px", display: "grid", gridTemplateColumns: "1.05fr .95fr", gap: 64, alignItems: "center" }} className="teams-hero">
        <div>
          <span style={{ display: "inline-block", padding: "6px 11px", border: `1.5px solid ${c.ink}`, borderRadius: 99, background: c.blush, fontFamily: f.mono, fontSize: 13.5 }}>PINAI POUR LES ÉQUIPES</span>
          {/* Un seul h1 par page. Quand la liste « Mes équipes » est affichée
              au-dessus, c'est elle qui le porte, et le titre marketing passe
              en h2 — sinon deux h1 coexistaient sur le même écran. */}
          {authenticated
            ? <h2 style={{ margin: "22px 0 16px", fontFamily: f.serif, fontWeight: 500, fontSize: 62, lineHeight: 1.03, letterSpacing: "-.03em", textWrap: "balance" }}>Une IA qui connaît votre équipe.</h2>
            : <h1 style={{ margin: "22px 0 16px", fontFamily: f.serif, fontWeight: 500, fontSize: 62, lineHeight: 1.03, letterSpacing: "-.03em", textWrap: "balance" }}>Une IA qui connaît votre équipe.</h1>}
          <p style={{ margin: 0, maxWidth: "48ch", fontSize: 20, color: c.muted }}>Centralisez les connaissances utiles, attribuez des sièges à vos collègues et gardez une facturation simple. Chaque siège est un abonnement PinAI complet, au même prix que pour un compte individuel.</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 32 }} className="teams-benefits">
            {[['Connaissances partagées', 'Vos procédures et documents restent dans votre équipe.'], ['Sièges réattribuables', 'Un départ ne fait jamais disparaître les données personnelles.'], ['Quota individuel', 'Chaque membre garde sa propre enveloppe PinAI.'], ['Administration claire', 'Membres, invitations et facturation depuis un même espace.']].map(([title, body]) => <div key={title} style={{ padding: "14px 0", borderTop: `1.5px solid ${line(.25)}` }}><strong style={{ fontFamily: f.serif, fontWeight: 500, fontSize: 20 }}>{title}</strong><p style={{ margin: "4px 0 0", color: c.muted, fontSize: 16 }}>{body}</p></div>)}
          </div>
        </div>
        <form id="creer-equipe" onSubmit={(event) => { event.preventDefault(); void start(); }} style={{ padding: 26, background: c.card, border: `2px solid ${c.ink}`, borderRadius: 18, boxShadow: `6px 6px 0 ${c.ink}` }}>
          <span style={{ fontFamily: f.mono, fontSize: 13.5, color: c.faint }}>CONFIGURER VOTRE ÉQUIPE</span>
          <h2 style={{ margin: "10px 0 20px", fontFamily: f.serif, fontWeight: 500, fontSize: 34 }}>1 siège = 1 abonnement PinAI</h2>
          <label style={{ display: "grid", gap: 6, marginBottom: 14, fontSize: 14.5, fontWeight: 600 }}>Nom de l&apos;équipe<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. PinStudio" style={field} /></label>
          <SeatBundlePicker plans={availablePlans} quantities={quantities} onChange={setQuantities} disabled={busy} />
          {error ? <p role="alert" style={{ margin: "14px 0 0", color: c.red, fontSize: 14.5 }}>{error}</p> : null}
          <HButton type="submit" disabled={busy || selectedSeatBundle(quantities).length === 0} style={{ width: "100%", marginTop: 20, padding: "13px 16px", background: c.accentDeep, color: c.card, border: `2px solid ${c.ink}`, borderRadius: 10, boxShadow: `3px 3px 0 ${c.ink}`, fontWeight: 700, cursor: "pointer" }}>{busy ? "Préparation…" : authenticated ? requiresPayment ? "Continuer vers le paiement" : "Créer l'équipe" : "Commencer avec PinAI"}</HButton>
          <p style={{ margin: "10px 0 0", color: c.faint, fontSize: 13.5, textAlign: "center" }}>{authenticated ? requiresPayment ? "L'équipe apparaîtra après la confirmation du paiement." : "Vous inviterez les membres juste après la création." : "La création du compte ne prend qu'un instant."}</p>
        </form>
      </section>
      <section style={{ borderTop: `2px solid ${c.ink}`, background: c.sand }}><div style={{ maxWidth: 1120, margin: "0 auto", padding: "56px 40px", display: "flex", justifyContent: "space-between", gap: 32, flexWrap: "wrap" }}><div><h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 37 }}>Connaissances sans compromis sur la confidentialité.</h2><p style={{ color: c.muted, maxWidth: "58ch" }}>PinAI recherche uniquement les passages pertinents avant de répondre. Vos documents ne sont jamais copiés en entier dans une conversation, ni rendus accessibles aux membres d&apos;une autre équipe.</p></div><HLink href="/documentation" style={{ alignSelf: "center", padding: "10px 14px", border: `1.5px solid ${c.ink}`, borderRadius: 9, fontWeight: 600 }}>Découvrir la documentation →</HLink></div></section>
    </main>
  );
}
function TeamCards({ organizations }: { organizations: TeamSummary[] }) {
  if (!organizations.length) return <div style={{ padding: "18px 0 4px", color: c.muted }}><strong style={{ display: "block", color: c.ink, marginBottom: 4 }}>Vous n&apos;avez pas encore d&apos;équipe.</strong>Créez votre première équipe ci-dessous : elle apparaîtra ici dès que son paiement sera confirmé.</div>;
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>{organizations.map((organization) => <HLink key={organization.id} href={`/teams/${organization.id}`} style={{ display: "block", padding: 16, background: c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 10 }}><strong style={{ display: "block", fontSize: 19 }}>{organization.name}</strong><span style={{ display: "block", marginTop: 5, color: c.muted, fontSize: 14.5 }}>{organization.members} membre{organization.members > 1 ? "s" : ""} · {organization.usedSeats}/{organization.seats} sièges utilisés</span><span style={{ display: "block", marginTop: 10, fontWeight: 700 }}>Gérer l&apos;équipe →</span></HLink>)}</div>;
}
const field = { width: "100%", boxSizing: "border-box" as const, padding: "10px 11px", background: c.paper, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 8, font: "inherit" };
