"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { ChampLignes } from "@/components/admin/champs";
import { c, f, line } from "@/lib/theme";

const field = {
  padding: "9px 12px",
  background: c.paper,
  border: `1.5px solid ${c.ink}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
  outline: "none",
  width: "100%",
} as const;

const label = {
  fontSize: 12.5,
  fontFamily: f.mono,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: c.faint,
} as const;

type Audience = "TOUS" | "ABONNES" | "SANS_ABONNEMENT" | "FORFAIT";

type Campagne = {
  id: string;
  subject: string;
  audience: Audience;
  planId: string | null;
  sent: number;
  skipped: number;
};

type Etat = {
  mailConfigured: boolean;
  compte: {
    TOUS: number;
    ABONNES: number;
    SANS_ABONNEMENT: number;
    parForfait: Record<string, number>;
  };
  campagnes: Campagne[];
};

const AUDIENCES: [Audience, string][] = [
  ["TOUS", "Tout le monde"],
  ["ABONNES", "Comptes avec abonnement"],
  ["SANS_ABONNEMENT", "Comptes sans abonnement"],
  ["FORFAIT", "Un forfait précis"],
];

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
      <span style={label}>{title}</span>
      {hint ? (
        <span style={{ fontSize: 12.5, color: c.faint, marginTop: -3 }}>
          {hint}
        </span>
      ) : null}
      {children}
    </div>
  );
}

/**
 * Annonces par e-mail.
 *
 * Le nombre de destinataires s'affiche avant l'envoi, et la confirmation le
 * répète : un envoi groupé ne se rattrape pas, et l'écart entre « trois
 * testeurs » et « tous les comptes » ne tient qu'à un clic.
 *
 * Ce décompte exclut déjà ceux qui ont coupé les annonces. C'est le chiffre
 * réel, pas le nombre d'inscrits.
 */
export function EmailsPanel({
  etat,
  plans,
  onError,
}: {
  etat: Etat;
  plans: { id: string; name: string }[];
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [audience, setAudience] = useState<Audience>("TOUS");
  const [planId, setPlanId] = useState("");
  const [subject, setSubject] = useState("");
  const [heading, setHeading] = useState("");
  const [body, setBody] = useState<string[]>([]);
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaHref, setCtaHref] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultat, setResultat] = useState<string | null>(null);

  const destinataires =
    audience === "FORFAIT"
      ? (etat.compte.parForfait[planId] ?? 0)
      : etat.compte[audience];

  const pret =
    subject.trim().length > 2 &&
    heading.trim().length > 2 &&
    body.join("").trim().length > 2 &&
    (audience !== "FORFAIT" || planId !== "") &&
    destinataires > 0 &&
    etat.mailConfigured;

  async function envoyer() {
    const qui =
      audience === "FORFAIT"
        ? `le forfait ${plans.find((p) => p.id === planId)?.name ?? ""}`
        : (AUDIENCES.find(([a]) => a === audience)?.[1] ?? "").toLowerCase();

    const question =
      `Envoyer « ${subject.trim()} » à ${destinataires} destinataire(s) : ${qui} ?` +
      "\n\nUn envoi groupé ne se rattrape pas.";
    if (!window.confirm(question)) return;

    setBusy(true);
    onError(null);
    setResultat(null);
    try {
      const res = await fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          heading: heading.trim(),
          body: body.join("\n"),
          ctaLabel: ctaLabel.trim() || null,
          ctaHref: ctaHref.trim() || null,
          audience,
          planId: audience === "FORFAIT" ? planId : null,
        }),
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        onError(detail?.error ?? `L'envoi a échoué (${res.status}).`);
        return;
      }
      setResultat(
        `${detail.envoyes} message(s) parti(s)` +
          (detail.echecs > 0 ? `, ${detail.echecs} en échec` : ""),
      );
      setSubject("");
      setHeading("");
      setBody([]);
      setCtaLabel("");
      setCtaHref("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {!etat.mailConfigured ? (
        <div
          style={{
            padding: "12px 16px",
            background: c.amberBg,
            border: `2px solid ${c.ink}`,
            borderRadius: 12,
            fontSize: 14,
          }}
        >
          L&apos;envoi d&apos;e-mails n&apos;est pas configuré sur ce serveur :
          renseignez SMTP_USER et SMTP_PASSWORD.
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
          padding: "22px 24px",
          background: c.card,
          border: `2px solid ${c.ink}`,
          borderRadius: 16,
        }}
      >
        <Field title="Destinataires">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {AUDIENCES.map(([a, texte]) => (
              <button
                key={a}
                type="button"
                onClick={() => setAudience(a)}
                style={{
                  padding: "8px 14px",
                  fontSize: 13.5,
                  fontWeight: 600,
                  background: audience === a ? c.blush : c.paper,
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  color: c.ink,
                }}
              >
                {texte}
              </button>
            ))}
          </div>
        </Field>

        {audience === "FORFAIT" ? (
          <Field title="Forfait visé">
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              style={field}
            >
              <option value="">Choisir…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({etat.compte.parForfait[p.id] ?? 0})
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <div
          style={{
            padding: "10px 14px",
            background: c.sand,
            border: `1.5px solid ${line(0.2)}`,
            borderRadius: 10,
            fontSize: 14,
          }}
        >
          {`${destinataires} destinataire(s). Les comptes bloqués et ceux qui ont coupé les annonces sont déjà déduits.`}
        </div>

        <Field title="Objet de l'e-mail">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="PinAI v0.1.1 : documents joints et mémoire corrigeable"
            style={field}
          />
        </Field>

        <Field title="Titre dans le message">
          <input
            value={heading}
            onChange={(e) => setHeading(e.target.value)}
            placeholder="Ce qui change cette semaine"
            style={field}
          />
        </Field>

        <Field title="Message" hint="Un paragraphe par ligne.">
          <ChampLignes
            value={body}
            onChange={setBody}
            rows={7}
            placeholder="Rabbit lit maintenant vos PDF et vos fichiers Word."
            style={{ ...field, lineHeight: 1.6, resize: "vertical" }}
          />
        </Field>

        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 14 }}
        >
          <Field title="Bouton (facultatif)">
            <input
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="Voir les nouveautés"
              style={field}
            />
          </Field>
          <Field title="Lien du bouton" hint="Sur le site seulement.">
            <input
              value={ctaHref}
              onChange={(e) => setCtaHref(e.target.value)}
              placeholder="/changelog"
              style={field}
            />
          </Field>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <HButton
            onClick={envoyer}
            disabled={!pret || busy}
            style={{
              padding: "11px 20px",
              fontSize: 14,
              fontWeight: 600,
              background: pret && !busy ? c.accent : c.clay,
              color: pret && !busy ? c.card : c.faint,
              border: `2px solid ${c.ink}`,
              borderRadius: 10,
              cursor: pret && !busy ? "pointer" : "not-allowed",
            }}
            hover={pret && !busy ? { background: c.accentHover } : {}}
          >
            {busy ? "Envoi en cours…" : "Envoyer l'annonce"}
          </HButton>
          {resultat ? (
            <span style={{ fontSize: 14, color: c.greenText }}>{resultat}</span>
          ) : null}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span style={label}>Envois précédents</span>
        {etat.campagnes.length ? (
          etat.campagnes.map((camp) => (
            <div
              key={camp.id}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 14,
                padding: "12px 16px",
                background: c.card,
                border: `1.5px solid ${line(0.25)}`,
                borderRadius: 12,
                fontSize: 14,
              }}
            >
              <span style={{ flex: 1, fontWeight: 600 }}>{camp.subject}</span>
              <span style={{ color: c.muted, fontSize: 13 }}>
                {AUDIENCES.find(([a]) => a === camp.audience)?.[1]}
              </span>
              <span
                style={{ fontFamily: f.mono, fontSize: 12.5, color: c.faint }}
              >
                {camp.sent} envoyé(s)
                {camp.skipped > 0 ? ` · ${camp.skipped} en échec` : ""}
              </span>
            </div>
          ))
        ) : (
          <span style={{ fontSize: 14, color: c.muted }}>
            Aucune annonce envoyée pour l&apos;instant.
          </span>
        )}
      </div>
    </div>
  );
}
