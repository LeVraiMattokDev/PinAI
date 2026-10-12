"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { Interrupteur } from "@/components/ui/Interrupteur";
import { ChampDecimal, ChampNombre } from "@/components/admin/champs";
import { MODELES_CLAUDE } from "@/lib/anthropic-rules";
import { EFFORTS, LIBELLES_EFFORT, type Effort } from "@/lib/effort";
import { c, f, line } from "@/lib/theme";
import type { AdminPlan } from "@/components/admin/types";

export type AdminPersona = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  taglineEn: string | null;
  descriptionEn: string | null;
  llmProvider: "openrouter" | "salad" | "runpod" | "anthropic";
  model: string;
  provider: string | null;
  temperature: number | null;
  /** Effort imposé à cet assistant. Nul = celui du document global. */
  effort: Effort | null;
  coefficient: number;
  /** Tarif public de l'API, en micro-euros par million de jetons. */
  prixEntreeMicros: number;
  prixSortieMicros: number;
  systemPrompt: string | null;
  memoryInstructions: string | null;
  isDefault: boolean;
  isPublic: boolean;
  vision: boolean;
  position: number;
  allowedPlanIds: string[];
};

type Draft = Omit<AdminPersona, "id">;

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1px solid ${c.edge}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  width: "100%",
  fontFamily: "inherit",
} as const;

const label = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.04em",
  color: c.muted,
} as const;

const blank: Draft = {
  slug: "",
  name: "",
  tagline: "",
  description: "",
  taglineEn: "",
  descriptionEn: "",
  llmProvider: "openrouter",
  model: "",
  provider: null,
  temperature: null,
  effort: null,
  coefficient: 1,
  prixEntreeMicros: 0,
  prixSortieMicros: 0,
  systemPrompt: "",
  memoryInstructions: "",
  isDefault: false,
  isPublic: true,
  vision: false,
  position: 0,
  allowedPlanIds: [],
};

function Field({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={label}>{title}</span>
        {hint ? (
          <span style={{ fontSize: 11.5, color: c.faint }}>{hint}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function PersonaForm({
  draft,
  setDraft,
  plans,
  promptsGeneraux,
  onSubmit,
  onCancel,
  submitLabel,
  busy,
}: {
  draft: Draft;
  setDraft: (next: Draft) => void;
  plans: AdminPlan[];
  promptsGeneraux: { identite: string; memoire: string };
  onSubmit: () => void;
  onCancel: () => void;
  submitLabel: string;
  busy: boolean;
}) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft({ ...draft, [key]: value });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        padding: "22px 24px",
        background: c.card,
        border: `1px solid ${c.edge}`,
        borderRadius: 16,
      }}
    >
      <div
        style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 0.6fr", gap: 14 }}
      >
        <Field title="Nom montré à l'utilisateur">
          <input
            value={draft.name}
            onChange={(e) => {
              const name = e.target.value;
              setDraft({
                ...draft,
                name,
                slug:
                  draft.slug ||
                  name
                    .toLowerCase()
                    .normalize("NFD")
                    .replace(/[̀-ͯ]/g, "")
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, ""),
              });
            }}
            placeholder="PinAI"
            style={field}
          />
        </Field>
        <Field title="Slug">
          <input
            value={draft.slug}
            onChange={(e) =>
              set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))
            }
            style={{ ...field, fontFamily: f.mono }}
          />
        </Field>
        <Field title="Position">
          <ChampNombre
            value={draft.position}
            onChange={(n) => set("position", n)}
            style={field}
          />
        </Field>
      </div>

      <Field
        title="Ligne courte"
        hint="Affichée en infobulle sur le sélecteur du chat."
      >
        <input
          value={draft.tagline ?? ""}
          onChange={(e) => set("tagline", e.target.value)}
          placeholder="Rapide et direct, pour les questions courantes"
          style={field}
        />
      </Field>

      <Field
        title="Présentation"
        hint="Affichée sur la page publique Assistants. Vide, la ligne courte y sert."
      >
        <textarea
          value={draft.description ?? ""}
          onChange={(e) => set("description", e.target.value)}
          rows={3}
          placeholder="Ce qu'il fait bien, et quand le préférer aux autres."
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      {/* Les mêmes textes pour la version anglaise du site ; vides, le
          français s'affiche. */}
      <Field title="Ligne courte (anglais)" hint="Vide : la ligne française s'affiche aussi en anglais.">
        <input
          value={draft.taglineEn ?? ""}
          onChange={(e) => set("taglineEn", e.target.value)}
          placeholder="Fast and direct, for everyday questions"
          style={field}
        />
      </Field>

      <Field title="Présentation (anglais)" hint="Vide : la présentation française s'affiche aussi en anglais.">
        <textarea
          value={draft.descriptionEn ?? ""}
          onChange={(e) => set("descriptionEn", e.target.value)}
          rows={3}
          placeholder="What it does well, and when to pick it over the others."
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr", gap: 14 }}>
        <Field
          title="Provider LLM"
          hint="Choisi pour cet assistant seulement."
        >
          <select
            value={draft.llmProvider}
            onChange={(e) =>
              set("llmProvider", e.target.value as Draft["llmProvider"])
            }
            style={{ ...field, cursor: "pointer" }}
          >
            <option value="openrouter">OpenRouter</option>
            <option value="salad">SaladCloud</option>
            <option value="runpod">RunPod</option>
            <option value="anthropic">Anthropic (Claude)</option>
          </select>
        </Field>
        <Field
          title={draft.llmProvider === "salad" ? "Modèle SaladCloud" : draft.llmProvider === "runpod" ? "Modèle RunPod" : draft.llmProvider === "anthropic" ? "Modèle Claude" : "Modèle OpenRouter"}
          hint={
            draft.llmProvider === "salad"
              ? "Le modèle doit correspondre à SALAD_MODEL et au serveur vLLM derrière le Gateway."
              : draft.llmProvider === "runpod"
                ? "Identifiant exact servi par l'endpoint RunPod (nom du modèle ou alias vLLM). Jamais montré à l'utilisateur."
                : draft.llmProvider === "anthropic"
                  ? "Identifiant de l'API Anthropic, sans préfixe « anthropic/ ». Ceux de la liste ont leur tarif connu : leur coût est mesuré, pas modélisé. Jamais montré à l'utilisateur."
                  : "Jamais montré à l'utilisateur. Exemple : z-ai/glm-5.3-flash"
          }
        >
          <input
            value={draft.model}
            onChange={(e) => set("model", e.target.value.trim())}
            placeholder={draft.llmProvider === "anthropic" ? "claude-opus-5-5" : "z-ai/glm-5.3-flash"}
            list={draft.llmProvider === "anthropic" ? "modeles-claude" : undefined}
            style={{ ...field, fontFamily: f.mono }}
          />
          <datalist id="modeles-claude">
            {MODELES_CLAUDE.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Field>
        <Field
          title="Fournisseur OpenRouter"
          hint={
            draft.llmProvider !== "openrouter"
              ? "Réservé aux assistants OpenRouter."
              : "Vide, OpenRouter choisit et bascule si l'un tombe. Rempli, il n'ira nulle part ailleurs : le modèle doit être servi par ce fournisseur, sinon l'appel échoue."
          }
        >
          <input
            value={draft.provider ?? ""}
            onChange={(e) =>
              set("provider", e.target.value.trim() === "" ? null : e.target.value)
            }
            placeholder="Groq"
            disabled={draft.llmProvider !== "openrouter"}
            style={{ ...field, fontFamily: f.mono }}
          />
        </Field>
        <Field
          title="Température"
          hint={
            draft.llmProvider === "anthropic"
              ? "Non transmise : les modèles Claude récents la refusent."
              : "Vide = celle du document global."
          }
        >
          <ChampDecimal
            value={draft.temperature}
            onChange={(n) => set("temperature", n)}
            vide={null}
            max={2}
            placeholder="0,7"
            style={field}
          />
        </Field>
        <Field
          title="Effort de réflexion"
          hint={
            draft.llmProvider === "salad"
              ? "Avec Qwen/vLLM : Minimal ou Faible désactive le thinking ; Moyen ou Élevé l'active. Auto conserve le réglage du serveur."
              : draft.llmProvider === "runpod"
                ? "Le raisonnement se configure sur le serveur RunPod selon le modèle ; ce réglage n'est pas envoyé."
                : draft.llmProvider === "anthropic"
                  ? "Minimal vaut Faible chez Claude. Laisser au fournisseur pour Haiku 4.5, qui refuse ce réglage."
                  : "Le brouillon que le modèle écrit avant de répondre se facture et ne se lit pas. Baisser l'effort rend cet assistant plus rapide et moins cher."
          }
        >
          <select
            value={draft.effort ?? ""}
            disabled={draft.llmProvider === "runpod"}
            onChange={(e) =>
              set("effort", e.target.value === "" ? null : (e.target.value as Effort))
            }
            style={{ ...field, cursor: "pointer" }}
          >
            <option value="">Celui du document global</option>
            {EFFORTS.map((e) => (
              <option key={e} value={e}>
                {LIBELLES_EFFORT[e]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          title="Poids dans le quota"
          hint="1 = normal. 4 = consomme quatre fois plus vite."
        >
          <ChampDecimal
            value={draft.coefficient}
            onChange={(n) => set("coefficient", n ?? 1)}
            vide={1}
            max={50}
            placeholder="1"
            style={field}
          />
        </Field>
      </div>

      {/* Le tarif de l'API, à part du coefficient : celui-ci pèse sur le quota
          de l'abonnement, ceux-là se facturent aux crédits. Saisis en euros
          par million de jetons — l'unité que tous les fournisseurs publient et
          que les développeurs savent comparer — et stockés en micro-euros.
          Les deux doivent être posés pour que l'assistant sorte à l'API. */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <Field
          title="Prix API, entrée (€ / M jetons)"
          hint="0 des deux côtés : l'assistant n'est pas proposé à l'API."
        >
          <ChampDecimal
            value={draft.prixEntreeMicros / 1_000_000}
            onChange={(n) => set("prixEntreeMicros", Math.round((n ?? 0) * 1_000_000))}
            vide={0}
            max={100}
            placeholder="0.75"
            style={field}
          />
        </Field>
        <Field
          title="Prix API, sortie (€ / M jetons)"
          hint="La sortie se paie trois à cinq fois l'entrée."
        >
          <ChampDecimal
            value={draft.prixSortieMicros / 1_000_000}
            onChange={(n) => set("prixSortieMicros", Math.round((n ?? 0) * 1_000_000))}
            vide={0}
            max={100}
            placeholder="3.00"
            style={field}
          />
        </Field>
      </div>

      <Field
        title="Prompt système"
        hint="Il remplace l'identité générale — c'est là qu'on donne son nom à l'assistant. Les règles qui ne doivent jamais disparaître (éditeur, secret du modèle et des instructions) repartent de toute façon avec. Laissé vide, c'est le texte grisé ci-dessous qui s'applique ; le bouton le recopie pour que vous puissiez le retoucher."
      >
        <textarea
          value={draft.systemPrompt ?? ""}
          onChange={(e) => set("systemPrompt", e.target.value)}
          placeholder={promptsGeneraux.identite}
          rows={12}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
        {!draft.systemPrompt ? (
          <HButton
            onClick={() => set("systemPrompt", promptsGeneraux.identite)}
            style={{
              alignSelf: "flex-start",
              padding: "6px 12px",
              background: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 9,
              fontSize: 13,
              cursor: "pointer",
              color: c.ink,
            }}
            hover={{ background: c.blush }}
          >
            Partir du prompt général
          </HButton>
        ) : null}
      </Field>

      <Field
        title="Consignes de mémoire"
        hint="Vide, celles du document global s'appliquent."
      >
        <textarea
          value={draft.memoryInstructions ?? ""}
          onChange={(e) => set("memoryInstructions", e.target.value)}
          rows={6}
          style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
        />
      </Field>

      <Field
        title="Forfaits autorisés"
        hint="Aucun coché = accessible à tout le monde, y compris sans forfait."
      >
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {plans.map((p) => (
            <label
              key={p.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                fontSize: 13.5,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={draft.allowedPlanIds.includes(p.id)}
                onChange={(e) =>
                  set(
                    "allowedPlanIds",
                    e.target.checked
                      ? [...draft.allowedPlanIds, p.id]
                      : draft.allowedPlanIds.filter((x) => x !== p.id)
                  )
                }
                style={{ width: 15, height: 15, accentColor: c.accent }}
              />
              {p.name}
            </label>
          ))}
          {plans.length === 0 ? (
            <span style={{ fontSize: 13, color: c.faint }}>
              Aucun forfait défini.
            </span>
          ) : null}
        </div>
      </Field>

      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {(
          [
            ["isDefault", "Par défaut"],
            ["isPublic", "Proposé"],
            // À cocher d'après la fiche du modèle : PinBot n'envoie des captures
            // d'écran qu'aux assistants qui voient.
            ["vision", "Lit les images"],
          ] as const
        ).map(([key, text]) => (
          <label
            key={key}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            <Interrupteur actif={draft[key]} onChange={(v) => set(key, v)} libelle={text} largeur={36} hauteur={21} />
            {text}
          </label>
        ))}

        <div style={{ flex: 1 }} />

        <HButton
          onClick={onCancel}
          style={{
            padding: "9px 16px",
            background: "transparent",
            border: `1px solid ${line(0.4)}`,
            borderRadius: 10,
            fontSize: 14,
            cursor: "pointer",
            color: c.muted,
          }}
          hover={{ borderColor: c.ink, color: c.ink }}
        >
          Annuler
        </HButton>
        <HButton
          onClick={onSubmit}
          style={{
            padding: "9px 18px",
            background: c.accentDeep,
            color: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            boxShadow: c.ombre,
            fontSize: 14,
            fontWeight: 600,
            cursor: busy ? "wait" : "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          {busy ? "Un instant…" : submitLabel}
        </HButton>
      </div>
    </div>
  );
}

export function PersonasPanel({
  personas,
  plans,
  promptsGeneraux,
  onError,
}: {
  personas: AdminPersona[];
  plans: AdminPlan[];
  /** Consignes appliquées quand l'assistant n'en a pas de propre. */
  promptsGeneraux: { identite: string; memoire: string };
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(blank);
  const [busy, setBusy] = useState(false);

  /** Les forfaits qui ouvrent leurs conversations sur cet assistant. */
  const ouvrePour = (personaId: string) =>
    plans.filter((p) => p.defaultPersonaId === personaId).map((p) => p.name);

  async function save(url: string, method: "POST" | "PATCH") {
    setBusy(true);
    onError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          tagline: draft.tagline?.trim() || null,
          coefficient: draft.coefficient,
          description: draft.description?.trim() || null,
          taglineEn: draft.taglineEn?.trim() || null,
          descriptionEn: draft.descriptionEn?.trim() || null,
          systemPrompt: draft.systemPrompt?.trim() || null,
          memoryInstructions: draft.memoryInstructions?.trim() || null,
        }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `L'enregistrement a échoué (${res.status}).`);
        return;
      }
      setEditing(null);
      setCreating(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(persona: AdminPersona) {
    if (
      !window.confirm(
        `Supprimer « ${persona.name} » ? Les conversations menées avec lui sont conservées.`
      )
    ) {
      return;
    }
    onError(null);
    const res = await fetch(`/api/admin/personas/${persona.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      onError("La suppression a échoué.");
      return;
    }
    router.refresh();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span
          style={{ fontSize: 13.5, color: c.muted, maxWidth: "70ch" }}
        >
          Chaque assistant associe un nom public à un modèle et à ses propres
          consignes. Le nom du modèle ne quitte jamais le serveur.
        </span>
        <div style={{ flex: 1 }} />
        <HButton
          onClick={() => {
            setDraft({ ...blank, position: personas.length });
            setCreating(true);
            setEditing(null);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 16px",
            background: c.accentDeep,
            color: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            boxShadow: c.ombre,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
          Nouvel assistant
        </HButton>
      </div>

      {creating ? (
        <PersonaForm
          draft={draft}
          setDraft={setDraft}
          plans={plans}
          promptsGeneraux={promptsGeneraux}
          onSubmit={() => save("/api/admin/personas", "POST")}
          onCancel={() => setCreating(false)}
          submitLabel="Créer l'assistant"
          busy={busy}
        />
      ) : null}

      {personas.map((persona) =>
        editing === persona.id ? (
          <PersonaForm
            key={persona.id}
            draft={draft}
            setDraft={setDraft}
            plans={plans}
          promptsGeneraux={promptsGeneraux}
            onSubmit={() => save(`/api/admin/personas/${persona.id}`, "PATCH")}
            onCancel={() => setEditing(null)}
            submitLabel="Enregistrer"
            busy={busy}
          />
        ) : (
          <div
            key={persona.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              padding: "16px 20px",
              background: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 14,
              opacity: persona.isPublic ? 1 : 0.6,
            }}
          >
            <div
              className="admin-colonne"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 3,
                flex: 1,
                minWidth: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <span style={{ fontFamily: f.titre, fontSize: 20 }}>
                  {persona.name}
                </span>
                {persona.isDefault ? (
                  <span
                    style={{
                      padding: "2px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: c.accentDeep,
                      color: c.card,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 99,
                    }}
                  >
                    Par défaut
                  </span>
                ) : null}
                {!persona.isPublic ? (
                  <span
                    style={{
                      padding: "2px 9px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: c.clay,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 99,
                    }}
                  >
                    Masqué
                  </span>
                ) : null}
              </div>
              <span
                style={{ fontFamily: f.mono, fontSize: 12, color: c.muted }}
              >
                {persona.llmProvider === "salad" ? "SaladCloud" : persona.llmProvider === "runpod" ? "RunPod" : persona.llmProvider === "anthropic" ? "Anthropic" : "OpenRouter"}
                {` · ${persona.model}`}
                {persona.llmProvider === "openrouter" && persona.provider
                  ? ` via ${persona.provider}`
                  : ""}
                {persona.coefficient !== 1
                  ? ` · quota ×${persona.coefficient}`
                  : ""}
                {persona.temperature !== null
                  ? ` · température ${persona.temperature}`
                  : ""}
                              </span>
              <span style={{ fontSize: 12.5, color: c.faint }}>
                {persona.systemPrompt
                  ? "Prompt propre"
                  : "Prompt du document global"}
                {" · "}
                {persona.allowedPlanIds.length === 0
                  ? "tous les comptes"
                  : `réservé à ${persona.allowedPlanIds
                      .map((id) => plans.find((p) => p.id === id)?.name ?? "?")
                      .join(", ")}`}
              </span>
              {/* Dit avant la suppression ce qui retombera après : ces
                  forfaits reviendraient à l'assistant de l'installation. */}
              {ouvrePour(persona.id).length > 0 ? (
                <span style={{ fontSize: 12.5, color: c.faint }}>
                  assistant d&apos;accueil de {ouvrePour(persona.id).join(", ")}
                </span>
              ) : null}
            </div>

            <div style={{ display: "flex", gap: 8, flex: "none" }}>
              <HButton
                onClick={() => {
                  const { id: _drop, ...rest } = persona;
                  void _drop;
                  setDraft(rest);
                  setEditing(persona.id);
                  setCreating(false);
                }}
                style={{
                  padding: "7px 14px",
                  fontSize: 13.5,
                  fontWeight: 600,
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Modifier
              </HButton>
              <HButton
                onClick={() => remove(persona)}
                style={{
                  padding: "7px 14px",
                  fontSize: 13.5,
                  background: "transparent",
                  border: `1px solid ${line(0.4)}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
              >
                Supprimer
              </HButton>
            </div>
          </div>
        )
      )}

      {personas.length === 0 && !creating ? (
        <p style={{ margin: 0, fontSize: 14, color: c.faint }}>
          Aucun assistant. Le chat utilise alors le modèle et le prompt du
          document « Modèle et prompts ».{" "}
          <code style={{ fontFamily: f.mono }}>npm run db:seed</code> en crée
          deux.
        </p>
      ) : null}
    </div>
  );
}
