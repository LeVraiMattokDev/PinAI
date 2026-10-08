"use client";

import { localeIntl, type Langue } from "@/lib/langue-rules";
import { T_SIEGES } from "@/lib/textes/equipes";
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
  langue = "fr",
}: {
  plans: SeatBundlePlan[];
  quantities: Record<string, number>;
  onChange: (quantities: Record<string, number>) => void;
  disabled?: boolean;
  /**
   * Passée par le parent plutôt que lue dans le contexte : `useTextes` tire
   * `next/navigation`, que le lanceur de tests ne sait pas charger, et
   * `selectedSeatBundle` est testé depuis ce module.
   */
  langue?: Langue;
}) {
  const t = T_SIEGES[langue];
  const locale = localeIntl(langue);
  const total = plans.reduce(
    (sum, plan) => sum + plan.priceMonthlyCents * (quantities[plan.id] ?? 0),
    0,
  );
  const currency = plans.find((plan) => (quantities[plan.id] ?? 0) > 0)?.currency ?? plans[0]?.currency ?? "CHF";

  return <fieldset disabled={disabled} style={{ margin: 0, padding: 0, border: 0 }}>
    <legend style={{ marginBottom: 8, color: c.muted, fontSize: 12.5, fontWeight: 700 }}>{t.aAjouter}</legend>
    <div style={{ display: "grid", gap: 8 }}>
      {plans.map((plan) => {
        const quantity = quantities[plan.id] ?? 0;
        return <label key={plan.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 82px", gap: 10, alignItems: "center", padding: "9px 10px", background: c.sand, border: `1px solid ${line(.28)}`, borderRadius: 9 }}>
          <span><strong style={{ display: "block" }}>{plan.name}</strong><small style={{ color: c.muted }}>{t.parSiege(money(plan.priceMonthlyCents, plan.currency, locale))}</small></span>
          <input
            aria-label={t.nombre(plan.name)}
            type="number"
            min={0}
            max={100}
            value={quantity}
            onChange={(event) => onChange({ ...quantities, [plan.id]: Math.max(0, Math.min(100, Number(event.target.value) || 0)) })}
            style={{ width: "100%", boxSizing: "border-box", padding: "8px 9px", background: c.paper, color: c.ink, border: `1px solid ${c.edge}`, borderRadius: 7, font: "inherit", textAlign: "center" }}
          />
        </label>;
      })}
    </div>
    <div aria-live="polite" style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${line(.24)}` }}>
      <span style={{ color: c.muted, fontSize: 13 }}>{t.total(selectedSeatBundle(quantities).reduce((sum, item) => sum + item.quantity, 0))}</span>
      <strong style={{ fontFamily: f.mono }}>{t.parMois(money(total, currency, locale))}</strong>
    </div>
  </fieldset>;
}

function money(cents: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}
