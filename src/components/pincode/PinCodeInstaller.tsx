"use client";

import { useState } from "react";
import { c, f } from "@/lib/theme";

const SYSTEMS = {
  windows: {
    label: "Windows",
    detail: "Windows 10 ou plus récent · x64",
    command: "irm https://ai.pinstudio.ch/install.ps1 | iex",
    shell: "PowerShell",
  },
  macos: {
    label: "macOS",
    detail: "Apple Silicon ou Intel · macOS 10.15+",
    command: "curl -fsSL https://ai.pinstudio.ch/install.sh | sh",
    shell: "Terminal",
  },
  linux: {
    label: "Linux",
    detail: "Distribution x64 récente",
    command: "curl -fsSL https://ai.pinstudio.ch/install.sh | sh",
    shell: "Terminal",
  },
} as const;

type System = keyof typeof SYSTEMS;

export function PinCodeInstaller() {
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
      <div className="pincode-system-tabs" role="tablist" aria-label="Système d’exploitation">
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
          <span>{selected.detail}</span>
        </div>
        <div className="pincode-command-row">
          <code>{selected.command}</code>
          <button type="button" onClick={copy} aria-live="polite">
            {copied ? "Copié" : "Copier"}
          </button>
        </div>
      </div>

      <p style={{ margin: 0, color: c.faint, fontFamily: f.sans, fontSize: 13.5 }}>
        L’installateur choisit automatiquement la bonne version et vérifie son intégrité avant l’installation.
      </p>
    </div>
  );
}
