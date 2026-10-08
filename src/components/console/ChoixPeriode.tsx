"use client";

import { useRouter } from "next/navigation";
import { Segment } from "@/components/ui/Segment";
import { useTextes } from "@/components/ui/Langue";
import { T_CONSOLE } from "@/lib/textes/console";

/**
 * La fenêtre de la page Utilisation. Elle vit dans l'adresse (`?jours=`) :
 * une période choisie se partage et survit à un rechargement.
 */
export function ChoixPeriode({ jours }: { jours: number }) {
  const router = useRouter();
  const t = useTextes(T_CONSOLE).utilisation;
  return (
    <Segment
      aria-label={t.periode}
      size="sm"
      value={String(jours)}
      onChange={(v) => router.replace(`/console/utilisation?jours=${v}`, { scroll: false })}
      items={[
        { value: "7", label: t.jours(7) },
        { value: "30", label: t.jours(30) },
        { value: "90", label: t.jours(90) },
      ]}
    />
  );
}
