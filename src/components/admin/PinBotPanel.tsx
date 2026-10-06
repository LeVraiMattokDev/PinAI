"use client";

import { useCallback, useEffect, useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f } from "@/lib/theme";

/** L'occupation de PinBot en direct : ordinateurs allumés, tâches, routines. */

type Etat = {
  superviseur: boolean;
  maximum: number;
  bots: number;
  routines: number;
  taches: Record<string, number>;
  ordinateurs: { userId: string; email: string; etat: string; derniereActivite: string | null; enMain: boolean }[];
};

const heure = new Intl.DateTimeFormat("fr-CH", { hour: "2-digit", minute: "2-digit" });

export function PinBotPanel({ onError }: { onError: (m: string | null) => void }) {
  const [etat, setEtat] = useState<Etat | null>(null);

  const charger = useCallback(async () => {
    const r = await fetch("/api/admin/pinbot");
    if (!r.ok) return onError("Supervision de PinBot indisponible.");
    setEtat(await r.json());
  }, [onError]);

  useEffect(() => {
    const t0 = setTimeout(() => void charger(), 0);
    const t = setInterval(() => void charger(), 10_000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [charger]);

  const eteindre = async (userId: string) => {
    const r = await fetch("/api/admin/pinbot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, action: "eteindre" }),
    });
    if (!r.ok) onError("L'ordinateur n'a pas pu être éteint.");
    await charger();
  };

  if (!etat) return <p style={{ color: c.faint }}>Chargement…</p>;
  const tuile = (libelle: string, valeur: string) => (
    <div style={{ padding: 16, background: c.card, border: `1px solid ${c.edge}`, borderRadius: 14 }}>
      <div style={{ fontSize: 12.5, color: c.faint }}>{libelle}</div>
      <div style={{ fontSize: 26, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{valeur}</div>
    </div>
  );
  const enCours = (etat.taches.en_cours ?? 0) + (etat.taches.en_file ?? 0);
  const enAttente = (etat.taches.attend_accord ?? 0) + (etat.taches.attend_reponse ?? 0) + (etat.taches.attend_reprise ?? 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {!etat.superviseur ? (
        <p role="status" style={{ margin: 0, padding: 12, border: `1px solid ${c.amber}`, borderRadius: 12, fontSize: 14 }}>
          Superviseur non configuré : PinBot tourne sans ordinateur (PINBOT_SUPERVISEUR_URL et _JETON).
        </p>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12 }}>
        {tuile("Ordinateurs allumés", `${etat.ordinateurs.length} / ${etat.maximum}`)}
        {tuile("Tâches en cours", String(enCours))}
        {tuile("Attendent l'utilisateur", String(enAttente))}
        {tuile("Routines actives", String(etat.routines))}
      </div>
      <section style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Ordinateurs allumés</h2>
        {etat.ordinateurs.length === 0 ? <p style={{ margin: 0, color: c.faint, fontSize: 14 }}>Aucun en ce moment.</p> : null}
        {etat.ordinateurs.map((o) => (
          <div key={o.userId} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: c.card, border: `1px solid ${c.edge}`, borderRadius: 12 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{o.email}</span>
            <span style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
              {o.etat === "demarrage" ? "démarrage" : o.enMain ? "en main" : "allumé"}
              {o.derniereActivite ? ` · actif ${heure.format(new Date(o.derniereActivite))}` : ""}
            </span>
            <HButton
              onClick={() => void eteindre(o.userId)}
              style={{ padding: "6px 12px", borderRadius: 999, border: `1px solid ${c.edge}`, background: "transparent", color: c.ink, cursor: "pointer", fontSize: 13 }}
              hover={{ background: c.blush }}
            >
              Éteindre
            </HButton>
          </div>
        ))}
      </section>
      <p style={{ margin: 0, fontSize: 13, color: c.faint }}>
        {etat.bots} compte{etat.bots > 1 ? "s" : ""} ont un PinBot. L&apos;accès se règle par forfait (onglet Forfaits), la vision par assistant (onglet Assistants).
      </p>
    </div>
  );
}
