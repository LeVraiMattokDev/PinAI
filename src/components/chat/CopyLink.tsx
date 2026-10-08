"use client";

import { useState } from "react";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_FIL } from "@/lib/textes/fil";
import { c } from "@/lib/theme";

/** Copie l'adresse de la page courante dans le presse-papiers. */
export function CopyLink() {
  const [copied, setCopied] = useState(false);
  const t = useTextes(T_FIL);

  return (
    <HButton
      onClick={() => {
        if (!navigator.clipboard) return;
        void navigator.clipboard.writeText(window.location.href).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        });
      }}
      style={{
        padding: "6px 13px",
        fontSize: 13.5,
        background: c.card,
        border: `1px solid ${c.edge}`,
        borderRadius: 8,
        cursor: "pointer",
        color: c.ink,
      }}
      hover={{ background: c.blush }}
    >
      {copied ? t.lienCopie : t.copierLien}
    </HButton>
  );
}
