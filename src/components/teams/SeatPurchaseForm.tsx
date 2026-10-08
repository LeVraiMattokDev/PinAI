"use client";

import { useState } from "react";
import { SeatBundlePicker, selectedSeatBundle, type SeatBundlePlan } from "@/components/teams/SeatBundlePicker";
import { Interrupteur } from "@/components/ui/Interrupteur";
import { useLangue, useTextes } from "@/components/ui/Langue";
import { T_SIEGES } from "@/lib/textes/equipes";
import { c } from "@/lib/theme";

export function SeatPurchaseForm({
  plans,
  busy,
  onPurchase,
  admin = false,
}: {
  plans: SeatBundlePlan[];
  busy: boolean;
  onPurchase: (seats: { planId: string; quantity: number }[], complimentary: boolean) => Promise<boolean>;
  admin?: boolean;
}) {
  const t = useTextes(T_SIEGES);
  const langue = useLangue();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [complimentary, setComplimentary] = useState(false);
  const seats = selectedSeatBundle(quantities);

  async function submit() {
    if (!seats.length) return;
    if (await onPurchase(seats, complimentary)) {
      setQuantities({});
      setComplimentary(false);
    }
  }

  return <section style={{ marginBottom: 16, padding: 16, background: c.card, border: `1px solid ${c.edge}`, borderRadius: 12 }}>
    <h3 style={{ margin: "0 0 5px", fontSize: 18 }}>{t.plusieurs}</h3>
    <p style={{ margin: "0 0 14px", color: c.muted, fontSize: 13 }}>
      {t.plusieursTexte}
    </p>
    <SeatBundlePicker plans={plans} quantities={quantities} onChange={setQuantities} disabled={busy} langue={langue} />
    {admin ? <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, color: c.muted, fontSize: 13 }}>
      <Interrupteur actif={complimentary} onChange={setComplimentary} libelle={t.offert} largeur={36} hauteur={21} />
      {t.offertTexte}
    </label> : null}
    <button type="button" disabled={busy || !seats.length} onClick={() => void submit()} style={{ marginTop: 14, padding: "9px 12px", background: c.accentDeep, color: c.card, border: `1px solid ${c.edge}`, borderRadius: 8, fontWeight: 700, cursor: busy || !seats.length ? "not-allowed" : "pointer", opacity: busy || !seats.length ? .55 : 1 }}>
      {busy ? t.paiement : admin && complimentary ? t.ajouterOfferts : t.payer}
    </button>
  </section>;
}
