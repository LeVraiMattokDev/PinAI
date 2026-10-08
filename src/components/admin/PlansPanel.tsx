"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { Interrupteur } from "@/components/ui/Interrupteur";
import { ChampLignes, ChampNombre } from "@/components/admin/champs";
import { c, f, line } from "@/lib/theme";
import { dollars, nombre } from "@/lib/format";
import { emptyPlan, type AdminPlan, type PlanDraft } from "@/components/admin/types";

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1px solid ${c.edge}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  width: "100%",
} as const;

const label = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.04em",
  color: c.muted,
} as const;

/** Les prix sont stockés en centimes ; l'interface travaille en unités. */
const toUnits = (cents: number | null) =>
  cents === null ? "" : String(cents / 100).replace(".", ",");
const toCents = (units: string) => {
  const n = Number(units.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

/**
 * Ce que le formulaire a besoin de savoir d'un assistant.
 *
 * `allowedPlanIds` sert uniquement à prévenir : désigner comme assistant
 * d'accueil un assistant que le forfait n'a pas le droit d'ouvrir marche
 * quand même — la désignation vaut autorisation —, mais c'est presque
 * toujours un oubli, et le dire sur place évite de le chercher plus tard.
 */
export type AssistantDisponible = {
  id: string;
  name: string;
  isDefault: boolean;
  allowedPlanIds: string[];
};

/** Retire les champs calculés (`id`, `userCount`) pour ne garder que l'éditable. */
function toDraft(plan: AdminPlan): PlanDraft {
  return {
    slug: plan.slug,
    name: plan.name,
    tagline: plan.tagline,
    taglineEn: plan.taglineEn,
    featuresEn: plan.featuresEn,
    badgeEn: plan.badgeEn,
    priceMonthlyCents: plan.priceMonthlyCents,
    priceYearlyCents: plan.priceYearlyCents,
    currency: plan.currency,
    perLabel: plan.perLabel,
    perLabelYearly: plan.perLabelYearly,
    budgetMensuelCents: plan.budgetMensuelCents,
    imageQuota: plan.imageQuota,
    pinbotInclus: plan.pinbotInclus,
    pinbotHeuresMois: plan.pinbotHeuresMois,
    stripePriceMonthly: plan.stripePriceMonthly,
    stripePriceYearly: plan.stripePriceYearly,
    features: plan.features,
    badge: plan.badge,
    highlighted: plan.highlighted,
    isPublic: plan.isPublic,
    isFree: plan.isFree,
    etudiantEligible: plan.etudiantEligible,
    position: plan.position,
    defaultPersonaId: plan.defaultPersonaId,
    organizationId: plan.organizationId,
  };
}

function Field({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={label}>{title}</span>
      {children}
    </div>
  );
}

function PlanForm({
  draft,
  planId,
  personas,
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  busy,
}: {
  draft: PlanDraft;
  /** Nul tant que le forfait n'est pas enregistré : il n'a pas encore d'identifiant. */
  planId: string | null;
  personas: AssistantDisponible[];
  onChange: (next: PlanDraft) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitLabel: string;
  busy: boolean;
}) {
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) =>
    onChange({ ...draft, [key]: value });

  const assistantDeLInstallation = personas.find((p) => p.isDefault) ?? null;

  // Les équipes, pour réserver une offre sur mesure. Lues une fois, à
  // l'ouverture du formulaire.
  const [equipes, setEquipes] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let vivant = true;
    fetch("/api/admin/organizations")
      .then((r) => r.json())
      .then((b) => vivant && setEquipes((b?.organizations ?? []).map((o: { id: string; name: string }) => ({ id: o.id, name: o.name }))))
      .catch(() => {});
    return () => {
      vivant = false;
    };
  }, []);

  // Un forfait qu'on est en train de créer n'a pas encore d'identifiant : on ne
  // peut rien vérifier tant qu'il n'est pas enregistré.
  const choisi = personas.find((p) => p.id === draft.defaultPersonaId);
  const incoherence =
    choisi &&
    choisi.allowedPlanIds.length > 0 &&
    planId !== null &&
    !choisi.allowedPlanIds.includes(planId)
      ? `« ${choisi.name} » ne liste pas ce forfait parmi ceux qu'il accepte. Il s'ouvrira quand même — la désignation fait foi —, mais pensez à cocher ce forfait dans la fiche de l'assistant.`
      : null;

  // Ces trois champs gardent le texte tapé tel quel. Reformater à chaque
  // frappe depuis la valeur enregistrée effaçait la virgule à peine posée
  // (« 12, » redevenait « 12 ») et avalait la ligne vide qu'on venait
  // d'ajouter au contenu du forfait. Le nettoyage attend l'enregistrement.
  const [prixMensuel, setPrixMensuel] = useState(() =>
    toUnits(draft.priceMonthlyCents)
  );
  const [prixAnnuel, setPrixAnnuel] = useState(() =>
    toUnits(draft.priceYearlyCents)
  );

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        padding: "20px 22px",
        background: c.card,
        border: `1px solid ${c.edge}`,
        borderRadius: 16,
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 14,
        }}
      >
        <Field title="Nom">
          <input
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Atelier"
            style={field}
          />
        </Field>
        <Field title="Slug">
          <input
            value={draft.slug}
            onChange={(e) =>
              set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))
            }
            placeholder="atelier"
            style={{ ...field, fontFamily: f.mono }}
          />
        </Field>
        <Field title="Position">
          <ChampNombre
            value={draft.position}
            onChange={(n) => set("position", n)}
            style={field}
          />
        </Field>
      </div>

      <Field title="Accroche">
        <input
          value={draft.tagline ?? ""}
          onChange={(e) => set("tagline", e.target.value)}
          placeholder="Pour un usage régulier et personnel."
          style={field}
        />
      </Field>

      {/* La page Tarifs en anglais lit ces champs ; vides, elle reprend le
          français. */}
      <Field title="Accroche (anglais)">
        <input
          value={draft.taglineEn ?? ""}
          onChange={(e) => set("taglineEn", e.target.value)}
          placeholder="For regular, personal use."
          style={field}
        />
      </Field>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
        }}
      >
        <Field title="Prix mensuel">
          <input
            value={prixMensuel}
            inputMode="decimal"
            onChange={(e) => {
              setPrixMensuel(e.target.value);
              set("priceMonthlyCents", toCents(e.target.value));
            }}
            placeholder="12"
            style={field}
          />
        </Field>
        <Field title="Prix annuel (par mois)">
          <input
            value={prixAnnuel}
            inputMode="decimal"
            onChange={(e) => {
              setPrixAnnuel(e.target.value);
              set(
                "priceYearlyCents",
                e.target.value.trim() === "" ? null : toCents(e.target.value)
              );
            }}
            placeholder="9,60"
            style={field}
          />
        </Field>
        <Field title="Devise">
          <input
            value={draft.currency}
            onChange={(e) => set("currency", e.target.value.toUpperCase())}
            maxLength={3}
            style={field}
          />
        </Field>
        <Field title="Budget modèles, centimes $ / mois (0 = illimité)">
          <ChampNombre
            value={draft.budgetMensuelCents}
            onChange={(n) => set("budgetMensuelCents", n)}
            style={field}
          />
        </Field>
        <Field title="PinBot : heures d'ordinateur / mois (0 = sans ordinateur)">
          <ChampNombre
            value={draft.pinbotHeuresMois}
            onChange={(n) => set("pinbotHeuresMois", n)}
            style={field}
          />
        </Field>
      </div>

      <div
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}
      >
        <Field title="Mention de période">
          <input
            value={draft.perLabel}
            onChange={(e) => set("perLabel", e.target.value)}
            placeholder="/ mois"
            style={field}
          />
        </Field>
        <Field title="Mention annuelle">
          <input
            value={draft.perLabelYearly ?? ""}
            onChange={(e) =>
              set("perLabelYearly", e.target.value.trim() === "" ? null : e.target.value)
            }
            placeholder="/ mois, à l'année"
            style={field}
          />
        </Field>
        <Field title="Badge">
          <input
            value={draft.badge ?? ""}
            onChange={(e) =>
              set("badge", e.target.value.trim() === "" ? null : e.target.value)
            }
            placeholder="Populaire"
            style={field}
          />
        </Field>
        <Field title="Badge (anglais)">
          <input
            value={draft.badgeEn ?? ""}
            onChange={(e) =>
              set("badgeEn", e.target.value.trim() === "" ? null : e.target.value)
            }
            placeholder="Popular"
            style={field}
          />
        </Field>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: "14px 16px",
          background: c.sand,
          border: `1px solid ${line(0.2)}`,
          borderRadius: 12,
        }}
      >
        <span style={{ ...label, marginBottom: 2 }}>Stripe</span>
        <p style={{ margin: 0, fontSize: 13, color: c.muted }}>
          Le produit et les prix sont créés dans Stripe à l&apos;enregistrement.
          Changer un montant y crée un nouveau prix et archive l&apos;ancien :
          les abonnements en cours gardent le tarif auquel ils ont souscrit.
        </p>
        <div style={{ display: "flex", gap: 20, fontSize: 12.5, color: c.faint, fontFamily: f.mono, flexWrap: "wrap" }}>
          <span>mensuel : {draft.stripePriceMonthly ?? "—"}</span>
          <span>annuel : {draft.stripePriceYearly ?? "—"}</span>
        </div>
      </div>

      <Field title="Contenu du forfait — une ligne par élément">
        <ChampLignes
          value={draft.features}
          onChange={(lignes) => set("features", lignes)}
          rows={5}
          placeholder={
            "Usage quotidien confortable\nMémoire persistante incluse"
          }
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      <Field title="Contenu du forfait (anglais) : une ligne par élément">
        <ChampLignes
          value={draft.featuresEn}
          onChange={(lignes) => set("featuresEn", lignes)}
          rows={5}
          placeholder={"Comfortable daily use\nPersistent memory included"}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      <Field title="Réservé à l'équipe (offre sur mesure)">
        <select
          value={draft.organizationId ?? ""}
          onChange={(e) => set("organizationId", e.target.value || null)}
          style={field}
        >
          <option value="">Aucune : forfait ordinaire</option>
          {equipes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        {draft.organizationId ? (
          <span style={{ fontSize: 12.5, color: c.faint }}>
            Proposé seulement à cette équipe pour ses sièges, jamais sur la page Tarifs. Il doit être payant : Stripe le facture comme les autres sièges.
          </span>
        ) : null}
      </Field>

      <Field title="Assistant d'accueil">
        <select
          value={draft.defaultPersonaId ?? ""}
          onChange={(e) => set("defaultPersonaId", e.target.value || null)}
          style={field}
        >
          <option value="">
            Celui de l&apos;installation
            {assistantDeLInstallation
              ? ` (${assistantDeLInstallation.name})`
              : ""}
          </option>
          {personas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <p style={{ margin: 0, fontSize: 13, color: c.muted }}>
          L&apos;assistant sur lequel s&apos;ouvre une conversation neuve pour
          les comptes de ce forfait. L&apos;utilisateur reste libre d&apos;en
          choisir un autre parmi ceux auxquels il a droit.
        </p>
        {incoherence ? (
          <p
            role="status"
            style={{ margin: 0, fontSize: 13, color: c.red, fontWeight: 600 }}
          >
            {incoherence}
          </p>
        ) : null}
      </Field>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 22,
          flexWrap: "wrap",
        }}
      >
        {(
          [
            ["highlighted", "Mis en avant"],
            ["isPublic", "Visible sur la page Tarifs"],
            ["isFree", "Forfait des comptes sans abonnement"],
            // À cocher sur les premiers paliers seulement : la remise coûte le
            // plus cher en valeur absolue là où le tarif est le plus haut, et
            // personne n'étudie en payant le forfait du dessus.
            ["etudiantEligible", "Ouvert au tarif étudiant"],
            ["pinbotInclus", "PinBot compris"],
          ] as const
        ).map(([key, text]) => (
          <label
            key={key}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            <Interrupteur actif={draft[key]} onChange={(v) => set(key, v)} libelle={text} largeur={36} hauteur={21} />
            {text}
          </label>
        ))}

        <div style={{ flex: 1 }} />

        <HButton
          onClick={onCancel}
          style={{
            padding: "9px 16px",
            background: "transparent",
            border: `1px solid ${line(0.4)}`,
            borderRadius: 10,
            fontSize: 14,
            cursor: "pointer",
            color: c.muted,
          }}
          hover={{ borderColor: c.ink, color: c.ink }}
        >
          Annuler
        </HButton>
        <HButton
          onClick={onSubmit}
          style={{
            padding: "9px 18px",
            background: c.accentDeep,
            color: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            boxShadow: c.ombre,
            fontSize: 14,
            fontWeight: 600,
            cursor: busy ? "wait" : "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          {busy ? "Un instant…" : submitLabel}
        </HButton>
      </div>
    </div>
  );
}

export function PlansPanel({
  plans,
  personas,
  withoutPlan,
  onError,
}: {
  plans: AdminPlan[];
  personas: AssistantDisponible[];
  withoutPlan: number;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<PlanDraft>(emptyPlan);
  const [busy, setBusy] = useState(false);
  const [stripe, setStripe] = useState<{
    etat: string;
    message: string;
  } | null>(null);

  async function save(url: string, method: "POST" | "PATCH") {
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          tagline: draft.tagline?.trim() || null,
          // Les lignes vides servaient à taper ; elles ne partent pas.
          features: draft.features.map((l) => l.trim()).filter(Boolean),
          taglineEn: draft.taglineEn?.trim() || null,
          featuresEn: draft.featuresEn.map((l) => l.trim()).filter(Boolean),
        }),
      });
      const corps = await res.json().catch(() => null);
      if (!res.ok) {
        onError(corps?.error ?? `L'enregistrement a échoué (${res.status}).`);
        return;
      }
      // Le forfait est enregistré quoi qu'il arrive ; Stripe, lui, peut avoir
      // refusé. On le dit plutôt que de laisser croire que tout est en place.
      setStripe(corps?.stripe ?? null);
      setEditing(null);
      setCreating(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(plan: AdminPlan) {
    const message =
      plan.userCount > 0
        ? `Supprimer « ${plan.name} » ? ${plan.userCount} compte(s) s'y trouvent : ils resteront actifs mais sans forfait.`
        : `Supprimer « ${plan.name} » ?`;
    if (!window.confirm(message)) return;

    onError(null);
    const res = await fetch(`/api/admin/plans/${plan.id}`, { method: "DELETE" });
    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      onError(detail?.error ?? "La suppression a échoué.");
      return;
    }
    router.refresh();
  }

  // Vert quand Stripe a suivi, ambre quand il n'y avait rien à faire ou que la
  // clé manque, rouge quand il a refusé. Le forfait, lui, est toujours sauvé.
  const teinte =
    stripe?.etat === "ok"
      ? { fond: c.greenBg, bord: c.green }
      : stripe?.etat === "echec"
        ? { fond: c.redBg, bord: c.red }
        : { fond: c.amberBg, bord: c.amber };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {stripe ? (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            padding: "12px 15px",
            background: teinte.fond,
            border: `1.5px solid ${teinte.bord}`,
            borderRadius: 12,
            fontSize: 13.5,
          }}
        >
          <span style={{ flex: 1 }}>{stripe.message}</span>
          <button
            type="button"
            onClick={() => setStripe(null)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              cursor: "pointer",
              color: c.muted,
              fontSize: 13.5,
              textDecoration: "underline",
            }}
          >
            Fermer
          </button>
        </div>
      ) : null}

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ fontSize: 13.5, color: c.muted }}>
          {plans.length} forfait{plans.length > 1 ? "s" : ""} ·{" "}
          {withoutPlan} compte{withoutPlan > 1 ? "s" : ""} sans forfait
        </span>
        <div style={{ flex: 1 }} />
        <HButton
          onClick={() => {
            setDraft({ ...emptyPlan, position: plans.length });
            setCreating(true);
            setEditing(null);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 16px",
            background: c.accentDeep,
            color: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            boxShadow: c.ombre,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
          Nouveau forfait
        </HButton>
      </div>

      {creating ? (
        <PlanForm
          draft={draft}
          planId={null}
          personas={personas}
          onChange={setDraft}
          onSubmit={() => save("/api/admin/plans", "POST")}
          onCancel={() => setCreating(false)}
          submitLabel="Créer le forfait"
          busy={busy}
        />
      ) : null}

      {plans.map((plan) =>
        editing === plan.id ? (
          <PlanForm
            key={plan.id}
            draft={draft}
            planId={plan.id}
            personas={personas}
            onChange={setDraft}
            onSubmit={() => save(`/api/admin/plans/${plan.id}`, "PATCH")}
            onCancel={() => setEditing(null)}
            submitLabel="Enregistrer"
            busy={busy}
          />
        ) : (
          <div
            key={plan.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              padding: "18px 22px",
              background: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 16,
              boxShadow: plan.highlighted ? c.ombre : undefined,
              opacity: plan.isPublic ? 1 : 0.6,
            }}
          >
            <div
              className="admin-colonne"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                flex: 1,
                minWidth: 0,
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                <span style={{ fontFamily: f.titre, fontSize: 21 }}>
                  {plan.name}
                </span>
                <span
                  style={{
                    fontFamily: f.mono,
                    fontSize: 11.5,
                    color: c.faint,
                  }}
                >
                  {plan.slug}
                </span>
                {plan.badge ? (
                  <span
                    style={{
                      padding: "2px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: c.accentDeep,
                      color: c.card,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 99,
                    }}
                  >
                    {plan.badge}
                  </span>
                ) : null}
                {!plan.isPublic ? (
                  <span
                    style={{
                      padding: "2px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: c.clay,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 99,
                    }}
                  >
                    Masqué
                  </span>
                ) : null}
              </div>
              <span style={{ fontSize: 13.5, color: c.muted }}>
                {nombre(plan.priceMonthlyCents / 100)}{" "}
                {plan.currency} {plan.perLabel}
                {plan.priceYearlyCents !== null
                  ? ` · ${nombre(plan.priceYearlyCents / 100)} ${plan.currency} ${plan.perLabelYearly ?? "à l'année"}`
                  : ""}
                {" · "}
                {plan.budgetMensuelCents === 0
                  ? "sans limite"
                  : `${dollars(plan.budgetMensuelCents * 10_000)} de modèles / mois`}
                {plan.pinbotInclus
                  ? ` · PinBot${plan.pinbotHeuresMois > 0 ? `, ${plan.pinbotHeuresMois} h d'ordinateur / mois` : " sans ordinateur"}`
                  : ""}
                {plan.priceMonthlyCents > 0 && !plan.stripePriceMonthly
                  ? " · ⚠ sans prix Stripe, non achetable"
                  : ""}
                {" · "}
                {plan.userCount} compte{plan.userCount > 1 ? "s" : ""}
              </span>
              {plan.features.length > 0 ? (
                <span style={{ fontSize: 12.5, color: c.faint }}>
                  {plan.features.join(" · ")}
                </span>
              ) : null}
            </div>

            <div style={{ display: "flex", gap: 8, flex: "none" }}>
              <HButton
                onClick={() => {
                  setDraft(toDraft(plan));
                  setEditing(plan.id);
                  setCreating(false);
                }}
                style={{
                  padding: "7px 14px",
                  fontSize: 13.5,
                  fontWeight: 600,
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Modifier
              </HButton>
              <HButton
                onClick={() => remove(plan)}
                style={{
                  padding: "7px 14px",
                  fontSize: 13.5,
                  background: "transparent",
                  border: `1px solid ${line(0.4)}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
              >
                Supprimer
              </HButton>
            </div>
          </div>
        )
      )}

      {plans.length === 0 && !creating ? (
        <p style={{ margin: 0, fontSize: 14, color: c.faint }}>
          Aucun forfait. La page Tarifs restera vide tant qu&apos;il n&apos;y en
          a pas. <code style={{ fontFamily: f.mono }}>npm run db:seed</code> crée
          les trois forfaits d&apos;origine.
        </p>
      ) : null}
    </div>
  );
}
