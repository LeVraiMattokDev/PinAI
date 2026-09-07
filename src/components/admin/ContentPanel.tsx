"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { ChampLignes } from "@/components/admin/champs";
import { c, f, line } from "@/lib/theme";
import { DOCUMENTS } from "@/lib/cms/documents";
import { emptyItem, type FieldSpec } from "@/lib/cms/types";

/**
 * Formulaire construit à partir de la description d'un document. Aucun écran
 * n'est écrit à la main : ajouter un champ éditable se fait dans
 * src/lib/cms/documents.ts.
 */

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  outline: "none",
  width: "100%",
  fontFamily: "inherit",
} as const;

type Value = Record<string, unknown>;

function FieldEditor({
  spec,
  value,
  onChange,
  depth = 0,
}: {
  spec: FieldSpec;
  value: unknown;
  onChange: (next: unknown) => void;
  depth?: number;
}) {
  const labelBlock = (
    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <span
        style={{
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: "0.04em",
          color: c.muted,
        }}
      >
        {spec.label}
      </span>
      {spec.hint ? (
        <span style={{ fontSize: 11.5, color: c.faint }}>{spec.hint}</span>
      ) : null}
    </div>
  );

  if (spec.kind === "text") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {labelBlock}
        <input
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          style={field}
        />
      </div>
    );
  }

  if (spec.kind === "textarea") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {labelBlock}
        <textarea
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          rows={spec.rows ?? 3}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </div>
    );
  }

  if (spec.kind === "image") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {labelBlock}
        <ChampImage
          value={typeof value === "string" ? value : ""}
          onChange={onChange}
        />
      </div>
    );
  }

  if (spec.kind === "choix") {
    const courant =
      typeof value === "string" &&
      spec.options.some((o) => o.valeur === value)
        ? value
        : (spec.options[0]?.valeur ?? "");
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {labelBlock}
        <select
          value={courant}
          onChange={(e) => onChange(e.target.value)}
          aria-label={spec.label}
          style={{ ...field, cursor: "pointer" }}
        >
          {spec.options.map((o) => (
            <option key={o.valeur} value={o.valeur}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (spec.kind === "switch") {
    const actif = value === true;
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>{labelBlock}</div>
        <button
          type="button"
          onClick={() => onChange(!actif)}
          aria-pressed={actif}
          aria-label={spec.label}
          style={{
            width: 44,
            height: 25,
            flex: "none",
            borderRadius: 99,
            border: `2px solid ${c.ink}`,
            cursor: "pointer",
            padding: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: actif ? "flex-end" : "flex-start",
            background: actif ? c.accent : c.clay,
          }}
        >
          <span
            style={{
              width: 17,
              height: 17,
              borderRadius: "50%",
              background: c.ink,
              display: "block",
            }}
          />
        </button>
      </div>
    );
  }

  if (spec.kind === "lines") {
    const lines = Array.isArray(value) ? (value as string[]) : [];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {labelBlock}
        <ChampLignes
          value={lines}
          onChange={onChange}
          rows={Math.max(3, Math.min(12, lines.length + 1))}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </div>
    );
  }

  // Liste d'objets
  const items = Array.isArray(value) ? (value as Value[]) : [];
  const replace = (i: number, next: Value) =>
    onChange(items.map((it, j) => (j === i ? next : it)));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {labelBlock}
      {items.map((item, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            padding: "16px 18px",
            background: depth % 2 === 0 ? c.paper : c.card,
            border: `1.5px solid ${line(0.3)}`,
            borderRadius: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 12,
              color: c.faint,
            }}
          >
            <span style={{ fontFamily: f.mono }}>
              {spec.itemLabel} {i + 1}
            </span>
            <div style={{ flex: 1 }} />
            {i > 0 ? (
              <HButton
                onClick={() => {
                  const next = [...items];
                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                  onChange(next);
                }}
                aria-label="Monter"
                style={{
                  padding: "2px 8px",
                  fontSize: 12,
                  background: "transparent",
                  border: `1.5px solid ${line(0.3)}`,
                  borderRadius: 7,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.ink, color: c.ink }}
              >
                ↑
              </HButton>
            ) : null}
            {i < items.length - 1 ? (
              <HButton
                onClick={() => {
                  const next = [...items];
                  [next[i], next[i + 1]] = [next[i + 1], next[i]];
                  onChange(next);
                }}
                aria-label="Descendre"
                style={{
                  padding: "2px 8px",
                  fontSize: 12,
                  background: "transparent",
                  border: `1.5px solid ${line(0.3)}`,
                  borderRadius: 7,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.ink, color: c.ink }}
              >
                ↓
              </HButton>
            ) : null}
            <HButton
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              style={{
                padding: "2px 9px",
                fontSize: 12,
                background: "transparent",
                border: `1.5px solid ${line(0.3)}`,
                borderRadius: 7,
                cursor: "pointer",
                color: c.muted,
              }}
              hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
            >
              Retirer
            </HButton>
          </div>

          {spec.fields.map((sub) => (
            <FieldEditor
              key={sub.key}
              spec={sub}
              value={item[sub.key]}
              depth={depth + 1}
              onChange={(next) => replace(i, { ...item, [sub.key]: next })}
            />
          ))}
        </div>
      ))}

      <HButton
        onClick={() =>
          onChange(
            spec.ajoutEnTete
              ? [emptyItem(spec.fields), ...items]
              : [...items, emptyItem(spec.fields)]
          )
        }
        style={{
          alignSelf: "flex-start",
          padding: "7px 14px",
          fontSize: 13.5,
          fontWeight: 600,
          background: c.card,
          border: `1.5px solid ${c.ink}`,
          borderRadius: 9,
          cursor: "pointer",
          color: c.ink,
        }}
        hover={{ background: c.blush }}
      >
        + Ajouter {spec.itemLabel}
      </HButton>
    </div>
  );
}

export function ContentPanel({
  stored,
  onError,
}: {
  /** Ce qui est enregistré en base, par clé de document. */
  stored: Record<string, Value | undefined>;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [active, setActive] = useState(DOCUMENTS[0].key);
  const [drafts, setDrafts] = useState<Record<string, Value>>(() =>
    Object.fromEntries(
      DOCUMENTS.map((d) => [
        d.key,
        { ...(d.defaults as Value), ...(stored[d.key] ?? {}) },
      ])
    )
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const spec = DOCUMENTS.find((d) => d.key === active) ?? DOCUMENTS[0];
  const draft = drafts[active] ?? {};

  async function save() {
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(`/api/admin/content/${active}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `L'enregistrement a échoué (${res.status}).`);
        return;
      }
      setSaved(active);
      setTimeout(() => setSaved(null), 2000);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (
      !window.confirm(
        `Revenir au texte d'origine pour « ${spec.title} » ? Vos modifications sur ce document seront perdues.`
      )
    ) {
      return;
    }
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(`/api/admin/content/${active}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        onError("La réinitialisation a échoué.");
        return;
      }
      setDrafts((prev) => ({ ...prev, [active]: { ...(spec.defaults as Value) } }));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "220px 1fr",
        gap: 20,
        alignItems: "start",
      }}
    >
      <div
        className="r-colle"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 4,
          position: "sticky",
          top: 0,
        }}
      >
        {DOCUMENTS.map((d) => (
          <button
            key={d.key}
            type="button"
            onClick={() => setActive(d.key)}
            style={{
              textAlign: "left",
              padding: "9px 12px",
              borderRadius: 9,
              cursor: "pointer",
              fontSize: 14,
              fontWeight: d.key === active ? 600 : 400,
              background: d.key === active ? c.blush : "transparent",
              border: `1.5px solid ${d.key === active ? c.ink : "transparent"}`,
              color: c.ink,
            }}
          >
            {d.title}
            {stored[d.key] ? (
              <span
                style={{ color: c.accent, marginLeft: 6, fontSize: 12 }}
                title="Modifié"
              >
                ●
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 16,
            padding: "16px 20px",
            background: c.sand,
            border: `2px solid ${c.ink}`,
            borderRadius: 14,
          }}
        >
          <div
            className="admin-colonne"
            style={{ display: "flex", flexDirection: "column", flex: 1 }}
          >
            <span style={{ fontFamily: f.serif, fontSize: 20 }}>
              {spec.title}
            </span>
            <span style={{ fontSize: 13, color: c.muted, textWrap: "pretty" }}>
              {spec.description}
            </span>
          </div>
          <HButton
            onClick={reset}
            style={{
              flex: "none",
              padding: "8px 14px",
              fontSize: 13.5,
              background: "transparent",
              border: `1.5px solid ${line(0.4)}`,
              borderRadius: 9,
              cursor: "pointer",
              color: c.muted,
            }}
            hover={{ borderColor: c.ink, color: c.ink }}
          >
            Texte d&apos;origine
          </HButton>
          <HButton
            onClick={save}
            style={{
              flex: "none",
              padding: "8px 18px",
              background: c.accent,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 10,
              boxShadow: `3px 3px 0 ${c.ink}`,
              fontSize: 14,
              fontWeight: 600,
              cursor: busy ? "wait" : "pointer",
            }}
            hover={{ background: c.accentHover }}
          >
            {saved === active ? "Enregistré ✓" : "Enregistrer"}
          </HButton>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 18,
            padding: "22px 24px",
            background: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 16,
          }}
        >
          {spec.fields.map((fieldSpec) => (
            <FieldEditor
              key={fieldSpec.key}
              spec={fieldSpec}
              value={draft[fieldSpec.key]}
              onChange={(next) =>
                setDrafts((prev) => ({
                  ...prev,
                  [active]: { ...prev[active], [fieldSpec.key]: next },
                }))
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Choix d'une image d'illustration.
 *
 * Le fichier part au serveur dès qu'il est choisi, et c'est son adresse qui
 * est enregistrée dans le document. On voit ce qu'on a mis : un champ d'URL
 * seul obligerait à ouvrir un autre onglet pour savoir de quoi il s'agit.
 */
export function ChampImage({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const champ = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [souci, setSouci] = useState<string | null>(null);

  async function televerser(fichier: File | undefined) {
    if (!fichier) return;
    setEnvoi(true);
    setSouci(null);
    try {
      const corps = new FormData();
      corps.append("fichier", fichier);
      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: corps,
      });
      const lu = await res.json().catch(() => null);
      if (!res.ok) {
        setSouci(lu?.error ?? "Le téléversement a échoué.");
        return;
      }
      onChange(lu.url);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input
        ref={champ}
        type="file"
        accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.svg"
        hidden
        onChange={(e) => {
          void televerser(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {value ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: 8,
            background: c.sand,
            border: `1.5px solid ${line(0.25)}`,
            borderRadius: 10,
          }}
        >
          {/* Une image téléversée : next/image n'apporterait rien ici, et la
              console n'a pas d'enjeu de performance. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Illustration choisie"
            style={{
              width: 96,
              height: 64,
              objectFit: "cover",
              border: `1.5px solid ${c.ink}`,
              borderRadius: 7,
              flex: "none",
              background: c.card,
            }}
          />
          <span
            style={{
              flex: 1,
              minWidth: 0,
              fontSize: 12,
              fontFamily: f.mono,
              color: c.muted,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {value}
          </span>
          <button
            type="button"
            onClick={() => onChange("")}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 13,
              color: c.muted,
              textDecoration: "underline",
              flex: "none",
            }}
          >
            Retirer
          </button>
        </div>
      ) : null}

      <HButton
        onClick={() => champ.current?.click()}
        style={{
          alignSelf: "flex-start",
          padding: "7px 14px",
          fontSize: 13.5,
          background: c.card,
          border: `1.5px solid ${c.ink}`,
          borderRadius: 9,
          cursor: envoi ? "wait" : "pointer",
          color: c.ink,
        }}
        hover={{ background: c.blush }}
      >
        {envoi ? "Envoi…" : value ? "Remplacer l'image" : "Choisir une image"}
      </HButton>

      {souci ? (
        <span style={{ fontSize: 12.5, color: c.red }}>{souci}</span>
      ) : null}
    </div>
  );
}
