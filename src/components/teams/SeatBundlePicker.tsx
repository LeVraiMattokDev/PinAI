"use client";

import { c, f, line } from "@/lib/theme";

export type SeatBundlePlan = {
  id: string;
  name: string;
  priceMonthlyCents: number;
  currency: string;
};

export function selectedSeatBundle(quantities: Record<string, number>) {
  return Object.entries(quantities)
    .filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0)
    .map(([planId, quantity]) => ({ planId, quantity }));
}

export function SeatBundlePicker({
  plans,
  quantities,
  onChange,
  disabled = false,
}: {
  plans: SeatBundlePlan[];
  quantities: Record<string, number>;
  onChange: (quantities: Record<string, number>) => void;
  disabled?: boolean;
}) {
  const total = plans.reduce(
    (sum, plan) => sum + plan.priceMonthlyCents * (quantities[plan.id] ?? 0),
    0,
  );
  const currency = plans.find((plan) => (quantities[plan.id] ?? 0) > 0)?.currency ?? plans[0]?.currency ?? "CHF";

  return <fieldset disabled={disabled} style={{ margin: 0, padding: 0, border: 0 }}>
    <legend style={{ marginBottom: 8, color: c.muted, fontSize: 12.5, fontWeight: 700 }}>Sièges à ajouter</legend>
    <div style={{ display: "grid", gap: 8 }}>
      {plans.map((plan) => {
        const quantity = quantities[plan.id] ?? 0;
        return <label key={plan.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 82px", gap: 10, alignItems: "center", padding: "9px 10px", background: c.sand, border: `1.5px solid ${line(.28)}`, borderRadius: 9 }}>
          <span><strong style={{ display: "block" }}>{plan.name}</strong><small style={{ color: c.muted }}>{money(plan.priceMonthlyCents, plan.currency)} / siège / mois</small></span>
          <input
            aria-label={`Nombre de sièges ${plan.name}`}
            type="number"
            min={0}
            max={100}
            value={quantity}
            onChange={(event) => onChange({ ...quantities, [plan.id]: Math.max(0, Math.min(100, Number(event.target.value) || 0)) })}
            style={{ width: "100%", boxSizing: "border-box", padding: "8px 9px", background: c.paper, color: c.ink, border: `1.5px solid ${c.ink}`, borderRadius: 7, font: "inherit", textAlign: "center" }}
          />
        </label>;
      })}
    </div>
    <div aria-live="polite" style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 10, paddingTop: 10, borderTop: `1.5px solid ${line(.24)}` }}>
      <span style={{ color: c.muted, fontSize: 13 }}>{selectedSeatBundle(quantities).reduce((sum, item) => sum + item.quantity, 0)} siège(s)</span>
      <strong style={{ fontFamily: f.mono }}>{money(total, currency)} / mois</strong>
    </div>
  </fieldset>;
}

function money(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}
