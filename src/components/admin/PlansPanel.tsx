"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";
import { emptyPlan, type AdminPlan, type PlanDraft } from "@/components/admin/types";

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  outline: "none",
  width: "100%",
} as const;

const label = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.04em",
  color: c.muted,
} as const;

/** Les prix sont stockés en centimes ; l'interface travaille en euros. */
const toUnits = (cents: number | null) =>
  cents === null ? "" : String(cents / 100);
const toCents = (units: string) => {
  const n = Number(units.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

/** Retire les champs calculés (`id`, `userCount`) pour ne garder que l'éditable. */
function toDraft(plan: AdminPlan): PlanDraft {
  return {
    slug: plan.slug,
    name: plan.name,
    tagline: plan.tagline,
    priceMonthlyCents: plan.priceMonthlyCents,
    priceYearlyCents: plan.priceYearlyCents,
    currency: plan.currency,
    perLabel: plan.perLabel,
    perLabelYearly: plan.perLabelYearly,
    tokenQuota: plan.tokenQuota,
    stripePriceMonthly: plan.stripePriceMonthly,
    stripePriceYearly: plan.stripePriceYearly,
    features: plan.features,
    badge: plan.badge,
    highlighted: plan.highlighted,
    isPublic: plan.isPublic,
    position: plan.position,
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
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  busy,
}: {
  draft: PlanDraft;
  onChange: (next: PlanDraft) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitLabel: string;
  busy: boolean;
}) {
  const set = <K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) =>
    onChange({ ...draft, [key]: value });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        padding: "20px 22px",
        background: c.card,
        border: `2px solid ${c.ink}`,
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
          <input
            type="number"
            value={draft.position}
            onChange={(e) => set("position", Number(e.target.value))}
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

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
        }}
      >
        <Field title="Prix mensuel">
          <input
            value={toUnits(draft.priceMonthlyCents)}
            onChange={(e) => set("priceMonthlyCents", toCents(e.target.value))}
            placeholder="12"
            style={field}
          />
        </Field>
        <Field title="Prix annuel (par mois)">
          <input
            value={toUnits(draft.priceYearlyCents)}
            onChange={(e) =>
              set(
                "priceYearlyCents",
                e.target.value.trim() === "" ? null : toCents(e.target.value)
              )
            }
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
        <Field title="Tokens / mois (0 = illimité)">
          <input
            type="number"
            step={100000}
            value={draft.tokenQuota}
            onChange={(e) => set("tokenQuota", Number(e.target.value))}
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
      </div>

      <div
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
      >
        <Field title="Prix Stripe mensuel">
          <input
            value={draft.stripePriceMonthly ?? ""}
            onChange={(e) =>
              set(
                "stripePriceMonthly",
                e.target.value.trim() === "" ? null : e.target.value.trim()
              )
            }
            placeholder="price_1AbC…"
            style={{ ...field, fontFamily: f.mono }}
          />
        </Field>
        <Field title="Prix Stripe annuel">
          <input
            value={draft.stripePriceYearly ?? ""}
            onChange={(e) =>
              set(
                "stripePriceYearly",
                e.target.value.trim() === "" ? null : e.target.value.trim()
              )
            }
            placeholder="price_1XyZ…"
            style={{ ...field, fontFamily: f.mono }}
          />
        </Field>
      </div>

      <Field title="Contenu du forfait — une ligne par élément">
        <textarea
          value={draft.features.join("\n")}
          onChange={(e) =>
            set(
              "features",
              e.target.value.split("\n").map((l) => l.trim()).filter(Boolean)
            )
          }
          rows={5}
          placeholder={
            "Environ 1 500 messages par mois\nRéflexion approfondie incluse"
          }
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {(
          [
            ["highlighted", "Mis en avant"],
            ["isPublic", "Visible sur la page Tarifs"],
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
            <input
              type="checkbox"
              checked={draft[key]}
              onChange={(e) => set(key, e.target.checked)}
              style={{ width: 16, height: 16, accentColor: c.accent }}
            />
            {text}
          </label>
        ))}

        <div style={{ flex: 1 }} />

        <HButton
          onClick={onCancel}
          style={{
            padding: "9px 16px",
            background: "transparent",
            border: `1.5px solid ${line(0.4)}`,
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
            background: c.accent,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 10,
            boxShadow: `3px 3px 0 ${c.ink}`,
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
  withoutPlan,
  onError,
}: {
  plans: AdminPlan[];
  withoutPlan: number;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<PlanDraft>(emptyPlan);
  const [busy, setBusy] = useState(false);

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
        }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `L'enregistrement a échoué (${res.status}).`);
        return;
      }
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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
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
            background: c.accent,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 10,
            boxShadow: `3px 3px 0 ${c.ink}`,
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
              border: `2px solid ${c.ink}`,
              borderRadius: 16,
              boxShadow: plan.highlighted ? `4px 4px 0 ${c.ink}` : undefined,
              opacity: plan.isPublic ? 1 : 0.6,
            }}
          >
            <div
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
                <span style={{ fontFamily: f.serif, fontSize: 21 }}>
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
                      background: c.accent,
                      color: c.card,
                      border: `1.5px solid ${c.ink}`,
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
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 99,
                    }}
                  >
                    Masqué
                  </span>
                ) : null}
              </div>
              <span style={{ fontSize: 13.5, color: c.muted }}>
                {(plan.priceMonthlyCents / 100).toLocaleString("fr-CH")}{" "}
                {plan.currency} {plan.perLabel}
                {plan.priceYearlyCents !== null
                  ? ` · ${(plan.priceYearlyCents / 100).toLocaleString("fr-CH")} ${plan.currency} ${plan.perLabelYearly ?? "à l'année"}`
                  : ""}
                {" · "}
                {plan.tokenQuota === 0
                  ? "sans limite"
                  : `${plan.tokenQuota.toLocaleString("fr-CH")} tokens / mois`}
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
                  border: `1.5px solid ${c.ink}`,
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
                  border: `1.5px solid ${line(0.4)}`,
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
