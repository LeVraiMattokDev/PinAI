"use client";

import Link from "next/link";
import { c } from "@/lib/theme";

/**
 * L'onglet Ordinateur du panneau PinBot.
 *
 * Premier lot : le bot n'a pas encore d'ordinateur. L'onglet dit ce qui
 * viendra, ou ce que le forfait n'inclut pas.
 */
export function EcranOrdinateur({ inclus }: { inclus: boolean; attendReprise: boolean }) {
  if (!inclus) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14, color: c.muted }}>
        <p style={{ margin: 0 }}>
          Votre forfait inclut le bot, mais pas d&apos;heures d&apos;ordinateur. Avec un ordinateur, le
          bot navigue, remplit des formulaires, lance des commandes et vous rend des fichiers.
        </p>
        <Link href="/tarifs" style={{ color: c.ink, textDecoration: "underline" }}>
          Voir les forfaits
        </Link>
      </div>
    );
  }
  return <p style={{ margin: 0, fontSize: 14, color: c.muted }}>L&apos;ordinateur de PinBot arrive bientôt.</p>;
}
