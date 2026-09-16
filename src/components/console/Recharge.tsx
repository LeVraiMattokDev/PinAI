"use client";

import { useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

/**
 * Les boutons de recharge.
 *
 * Les montants viennent du serveur et non d'ici : la route n'accepte qu'une
 * liste fermée, et un bouton qui proposerait autre chose se ferait refuser.
 * Les afficher depuis la même source évite que les deux divergent.
 */
export function Recharge({ montants }: { montants: readonly number[] }) {
  const [envoi, setEnvoi] = useState<number | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  async function acheter(centimes: number) {
    if (envoi !== null) return;
    setEnvoi(centimes);
    setErreur(null);
    try {
      const res = await fetch("/api/credits/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ centimes }),
      });
      const corps = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !corps?.url) {
        setErreur(corps?.error ?? "La page de paiement n'a pas pu être ouverte.");
        setEnvoi(null);
        return;
      }
      // On ne remet pas `envoi` à zéro : la page part chez Stripe, et un
      // bouton qui redevient cliquable pendant la redirection invite au
      // double paiement.
      window.location.assign(corps.url);
    } catch (cause) {
      console.error("recharge", cause);
      setErreur("La page de paiement n'a pas pu être ouverte. Vérifiez votre connexion.");
      setEnvoi(null);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {montants.map((centimes) => (
          <HButton
            key={centimes}
            type="button"
            disabled={envoi !== null}
            onClick={() => void acheter(centimes)}
            style={{
              padding: "13px 22px",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 12,
              boxShadow: `3px 3px 0 ${c.ink}`,
              fontFamily: f.serif,
              fontSize: 21,
              fontWeight: 500,
              cursor: envoi !== null ? "wait" : "pointer",
              opacity: envoi !== null && envoi !== centimes ? 0.5 : 1,
            }}
            hover={{ background: c.blush }}
          >
            {envoi === centimes ? "Ouverture…" : `${centimes / 100} €`}
          </HButton>
        ))}
      </div>
      {erreur ? (
        <p role="alert" style={{ marginTop: 12, color: c.red }}>
          {erreur}
        </p>
      ) : null}
      <p
        style={{
          margin: "16px 0 0",
          padding: "12px 16px",
          background: c.sand,
          border: `1.5px solid ${line(0.2)}`,
          borderRadius: 11,
          fontSize: 14.5,
          color: c.muted,
          maxWidth: "70ch",
          textWrap: "pretty",
        }}
      >
        Les crédits n&apos;expirent pas et ne se renouvellent pas tout seuls. Ils servent
        uniquement à l&apos;API : votre forfait PinAI et son volume mensuel ne changent pas, et
        épuiser l&apos;un ne coupe jamais l&apos;autre.
      </p>
    </div>
  );
}
