"use client";

import { useState } from "react";
import { useTextes } from "@/components/ui/Langue";
import { T_PINCODE } from "@/lib/textes/pincode";
import { c, f } from "@/lib/theme";

// `detail` désigne la clé du texte, traduit : la commande, elle, ne change pas.
const SYSTEMS = {
  windows: {
    label: "Windows",
    detail: "windows",
    command: "irm https://ai.pinstudio.ch/install.ps1 | iex",
    shell: "PowerShell",
  },
  macos: {
    label: "macOS",
    detail: "macos",
    command: "curl -fsSL https://ai.pinstudio.ch/install.sh | sh",
    shell: "Terminal",
  },
  linux: {
    label: "Linux",
    detail: "linux",
    command: "curl -fsSL https://ai.pinstudio.ch/install.sh | sh",
    shell: "Terminal",
  },
} as const;

type System = keyof typeof SYSTEMS;

export function PinCodeInstaller() {
  const t = useTextes(T_PINCODE);
  const [system, setSystem] = useState<System>("windows");
  const [copied, setCopied] = useState(false);
  const selected = SYSTEMS[system];

  async function copy() {
    await navigator.clipboard.writeText(selected.command);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="pincode-installer">
      <div className="pincode-system-tabs" role="tablist" aria-label={t.systeme}>
        {(Object.entries(SYSTEMS) as [System, (typeof SYSTEMS)[System]][]).map(([key, value]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={system === key}
            onClick={() => {
              setSystem(key);
              setCopied(false);
            }}
            style={{
              background: system === key ? c.ink : "transparent",
              color: system === key ? c.card : c.ink,
              borderColor: system === key ? c.ink : "transparent",
            }}
          >
            {value.label}
          </button>
        ))}
      </div>

      <div className="pincode-command-card">
        <div className="pincode-command-meta">
          <span>{selected.shell}</span>
          <span>{t[selected.detail]}</span>
        </div>
        <div className="pincode-command-row">
          <code>{selected.command}</code>
          <button type="button" onClick={copy} aria-live="polite">
            {copied ? t.copie : t.copier}
          </button>
        </div>
      </div>

      <p style={{ margin: 0, color: c.faint, fontFamily: f.sans, fontSize: 13.5 }}>
        {t.integrite}
      </p>
    </div>
  );
}
