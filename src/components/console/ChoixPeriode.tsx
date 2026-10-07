"use client";

import { useRouter } from "next/navigation";
import { Segment } from "@/components/ui/Segment";

/**
 * La fenêtre de la page Utilisation. Elle vit dans l'adresse (`?jours=`) :
 * une période choisie se partage et survit à un rechargement.
 */
export function ChoixPeriode({ jours }: { jours: number }) {
  const router = useRouter();
  return (
    <Segment
      aria-label="Période"
      size="sm"
      value={String(jours)}
      onChange={(v) => router.replace(`/console/utilisation?jours=${v}`, { scroll: false })}
      items={[
        { value: "7", label: "7 jours" },
        { value: "30", label: "30 jours" },
        { value: "90", label: "90 jours" },
      ]}
    />
  );
}
