"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  EncadreEtudiant,
  type EtatDemande,
  type OffrePublique,
} from "@/components/tarifs/EncadreEtudiant";
import { HButton, HLink } from "@/components/ui/interactive";
import { Halo } from "@/components/ui/effets";
import { formatPrice } from "@/lib/format";
import { prixRemise, remiseEtudianteApplicable } from "@/lib/remise";
import { remiseAnnuelle } from "@/lib/tarifs-rules";
import { c, f, line } from "@/lib/theme";

/** Forfait tel que rendu par la page, dérivé de la base. */
export type PublicPlan = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  /**
   * Les montants voyagent en centimes, et non déjà mis en forme : le tarif
   * étudiant se calcule dans le navigateur, à la bascule, et il doit tomber
   * sur le centime que Stripe facturera.
   */
  priceMonthlyCents: number;
  priceYearlyCents: number | null;
  currency: string;
  priceMonthly: string;
  priceYearly: string | null;
  perLabel: string;
  perLabelYearly: string | null;
  features: string[];
  badge: string | null;
  highlighted: boolean;
  /** Un forfait sans prix Stripe ne peut pas être souscrit en ligne. */
  purchasable: boolean;
  free: boolean;
  /** Ce forfait porte-t-il la remise étudiante ? */
  etudiantEligible: boolean;
  /** Volume rapporté au plus petit forfait (« ×3,4 »), jamais un montant. */
  volume: string | null;
  /** Images par cycle hebdomadaire. */
  images: number;
  pinbot: boolean;
  heuresOrdinateur: number;
};

export type TarifsContent = {
  title: string;
  intro: string;
  tableTitle: string;
  tableHead: string[];
  tableRows: { label: string; values: string[] }[];
  tableNote: string;
  faqTitle: string;
  faq: { q: string; a: string }[];
};

const GOUTTIERE = "clamp(16px, 5vw, 40px)";
const DOUX = [0.22, 0.61, 0.36, 1] as const;

const images = (n: number) => (n > 0 ? `${n} image${n > 1 ? "s" : ""} / semaine` : null);

export function TarifsView({
  plans,
  content,
  isAuthenticated,
  currentPlanId,
  offre,
  demande,
  motifRefus,
  finDroit,
}: {
  plans: PublicPlan[];
  content: TarifsContent;
  isAuthenticated: boolean;
  currentPlanId: string | null;
  /** Le tarif étudiant, tel que la console l'a réglé. */
  offre: OffrePublique;
  /** Où en est la demande de ce compte. */
  demande: EtatDemande;
  motifRefus: string | null;
  /** Échéance du droit accordé, déjà mise en forme. */
  finDroit: string | null;
}) {
  const router = useRouter();
  const [yearly, setYearly] = useState(false);
  const [etudiant, setEtudiant] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /*
   * La remise part avec la souscription seulement là où elle s'applique.
   *
   * Sans cette précaution, quelqu'un qui a le tarif étudiant et qui laisse la
   * bascule active ne pourrait plus prendre un forfait fermé à l'offre : la
   * caisse refuserait la demande au lieu de lui vendre le forfait au prix
   * qu'il voit affiché.
   */
  async function subscribe(plan: PublicPlan) {
    // Chemin de paiement : deux clics rapides ouvraient deux sessions Stripe
    // Checkout. Le curseur `wait` seul ne bloquait rien.
    if (busy) return;
    setBusy(plan.id);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          interval: yearly ? "year" : "month",
          etudiant:
            remiseActive &&
            remiseEtudianteApplicable({
              etudiant,
              eligible: plan.etudiantEligible,
              annuel: yearly,
            }),
        }),
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        setError(detail?.error ?? "La souscription a échoué.");
        return;
      }
      if (detail?.free) {
        router.push("/chat");
        router.refresh();
        return;
      }
      // Stripe héberge la page de paiement : on quitte l'application.
      window.location.assign(detail.url);
    } catch {
      setError("Le serveur n'a pas répondu.");
    } finally {
      setBusy(null);
    }
  }
  const hasYearly = plans.some((p) => p.priceYearly !== null);
  const meilleureRemise = Math.max(
    0,
    ...plans.map((p) => remiseAnnuelle(p.priceMonthlyCents, p.priceYearlyCents) ?? 0),
  );

  /*
   * La remise étudiante et le tarif annuel ne se cumulent pas : choisir l'un
   * relâche l'autre, plutôt que de laisser cocher les deux pour n'en appliquer
   * qu'un à la caisse. Le choix reste entier — la personne compare les deux
   * prix en deux clics.
   */
  const choisirAnnuel = (annuel: boolean) => {
    setYearly(annuel);
    if (annuel) setEtudiant(false);
  };
  const choisirEtudiant = (veut: boolean) => {
    setEtudiant(veut);
    if (veut) setYearly(false);
  };

  /** La remise est-elle appliquée aux prix affichés, en ce moment ? */
  const remiseActive =
    offre.actif && etudiant && demande === "ACCEPTEE" && !yearly;

  // La remise ne s'applique qu'à ce qui se paie, et qu'aux forfaits qui la
  // portent : un forfait gratuit remisé afficherait « 0 EUR au lieu de
  // 0 EUR », et le plus cher n'a jamais été de l'offre.
  const remiser = (plan: PublicPlan, centimes: number) =>
    remiseActive &&
    centimes > 0 &&
    remiseEtudianteApplicable({
      etudiant,
      eligible: plan.etudiantEligible,
      annuel: yearly,
    })
      ? formatPrice(prixRemise(centimes, offre.remise), plan.currency)
      : null;

  /** Le prix affiché, la remise éventuelle, et la ligne qui l'explique. */
  const prixDe = (p: PublicPlan) => {
    const annuel = yearly && p.priceYearly !== null;
    const centimes = (annuel ? p.priceYearlyCents : p.priceMonthlyCents) ?? 0;
    const remise = remiser(p, centimes);
    const plein = annuel ? p.priceYearly! : p.priceMonthly;
    const pct = remiseAnnuelle(p.priceMonthlyCents, p.priceYearlyCents);
    let precision: string | null = null;
    if (annuel && p.priceYearlyCents !== null) {
      precision = `soit ${formatPrice(p.priceYearlyCents * 12, p.currency)} par an${pct ? ` · −${pct} %` : ""}`;
    } else if (!p.free && p.priceYearly !== null && !remise) {
      precision = `ou ${p.priceYearly} à l'année`;
    }
    return {
      affiche: remise ?? plein,
      barre: remise ? plein : null,
      unite: annuel ? (p.perLabelYearly ?? p.perLabel) : p.perLabel,
      precision,
    };
  };

  /** Ce que le forfait donne, lu dans la base plutôt que retapé à la main. */
  const faitsDe = (p: PublicPlan): { label: string; valeur: string }[] =>
    [
      p.volume ? { label: "Volume", valeur: p.volume === "×1" ? "Référence" : p.volume } : null,
      images(p.images) ? { label: "Images", valeur: images(p.images)! } : null,
      p.pinbot
        ? p.heuresOrdinateur > 0
          ? { label: "Ordinateur PinBot", valeur: `${p.heuresOrdinateur} h / mois` }
          : { label: "PinBot", valeur: "Sans ordinateur" }
        : null,
    ].filter((x): x is { label: string; valeur: string } => x !== null);

  const payants = plans.filter((p) => !p.free);
  const gratuits = plans.filter((p) => p.free);

  const bouton = (p: PublicPlan, pleine: boolean) => {
    const base: CSSProperties = {
      marginTop: pleine ? "auto" : 0,
      display: "block",
      textAlign: "center",
      padding: "12px 18px",
      background: p.highlighted ? c.signature : "transparent",
      color: p.highlighted ? c.card : c.ink,
      border: `1px solid ${p.highlighted ? c.signature : line(0.22)}`,
      borderRadius: 11,
      fontWeight: 600,
      fontSize: 16,
      whiteSpace: "nowrap",
    };
    const survol = { background: c.accentHover, color: c.card, borderColor: c.accentHover };
    if (p.id === currentPlanId) {
      return (
        <div style={{ ...base, background: c.sand, color: c.muted, border: `1px solid ${c.edge}` }}>
          Votre forfait actuel
        </div>
      );
    }
    if (!isAuthenticated) {
      return (
        <HLink
          href={`/connexion?mode=signup&next=${encodeURIComponent("/tarifs")}`}
          style={base}
          hover={survol}
        >
          {p.free ? "Commencer gratuitement" : `Choisir ${p.name}`}
        </HLink>
      );
    }
    if (p.purchasable || p.free) {
      return (
        <HButton
          onClick={() => subscribe(p)}
          disabled={!!busy}
          style={{
            ...base,
            width: pleine ? "100%" : undefined,
            cursor: busy ? "wait" : "pointer",
            opacity: busy && busy !== p.id ? 0.6 : 1,
          }}
          hover={survol}
        >
          {busy === p.id
            ? "Redirection…"
            : p.free
              ? `Passer à ${p.name}`
              : `Choisir ${p.name}`}
        </HButton>
      );
    }
    return (
      <HLink href="/contact" style={base} hover={{ background: c.blush }}>
        Nous écrire
      </HLink>
    );
  };

  return (
    <>
      <section
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: `68px ${GOUTTIERE} 36px`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 16,
          textAlign: "center",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: f.affiche,
            fontWeight: 500,
            fontSize: "clamp(40px, 7vw, 59px)",
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          {content.title}
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "56ch",
            fontSize: 18.5,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          {content.intro}
        </p>
        {hasYearly ? (
          <Periode annuel={yearly} onChange={choisirAnnuel} remise={meilleureRemise} />
        ) : null}
      </section>

      {offre.actif ? (
        <section style={{ maxWidth: 1180, margin: "0 auto", padding: `0 ${GOUTTIERE} 26px` }}>
          <EncadreEtudiant
            offre={offre}
            etat={demande}
            motif={motifRefus}
            fin={finDroit}
            forfaits={plans.filter((p) => p.etudiantEligible).map((p) => p.name)}
            connecte={isAuthenticated}
            applique={etudiant}
            onBascule={choisirEtudiant}
          />
        </section>
      ) : null}

      <section style={{ maxWidth: 1180, margin: "0 auto", padding: `0 ${GOUTTIERE} 76px` }}>
        {remiseActive ? (
          <p style={{ margin: "0 0 18px", fontSize: 16, color: c.muted, textAlign: "center" }}>
            Prix mensuels affichés avec la remise étudiante de {offre.remise} %,
            sur les forfaits qui la portent. Les autres restent au plein tarif.
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            style={{
              margin: "0 0 18px",
              padding: "12px 16px",
              background: c.redBg,
              border: `1.5px solid ${c.red}`,
              borderRadius: 12,
              fontSize: 16,
            }}
          >
            {error}
          </p>
        ) : null}
        {plans.length === 0 ? (
          <p style={{ margin: 0, textAlign: "center", color: c.faint, fontSize: 17 }}>
            Aucun forfait publié pour l&apos;instant.
          </p>
        ) : null}

        {payants.length > 0 ? (
          <div
            style={{
              display: "grid",
              /*
               * Quatre forfaits payants tiennent sur une rangée à pleine
               * largeur, et se replient d'eux-mêmes à deux puis à un : une
               * colonne fixe à trois laissait le quatrième seul sur sa ligne.
               */
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 236px), 1fr))",
              gap: 16,
              alignItems: "stretch",
            }}
          >
            {payants.map((p) => {
              const prix = prixDe(p);
              return (
                <div
                  key={p.id}
                  data-spot
                  style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    gap: 18,
                    padding: "26px 22px 22px",
                    background: p.highlighted ? c.blush : c.card,
                    border: `1px solid ${p.highlighted ? c.signature : c.edge}`,
                    borderRadius: 18,
                    boxShadow: p.highlighted ? `${c.ombre}, 0 0 60px ${c.signatureHalo}` : "none",
                    overflow: "hidden",
                  }}
                >
                  <Halo />
                  <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <h2 style={{ margin: 0, fontFamily: f.titre, fontWeight: 600, fontSize: 22 }}>{p.name}</h2>
                      {p.badge ? (
                        <span
                          style={{
                            padding: "3px 10px",
                            fontSize: 13,
                            fontWeight: 600,
                            background: c.signature,
                            color: c.card,
                            borderRadius: 99,
                          }}
                        >
                          {p.badge}
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                        {prix.barre ? (
                          <span style={{ fontSize: 19, color: c.faint, textDecoration: "line-through" }}>
                            {prix.barre}
                          </span>
                        ) : null}
                        <Prix texte={prix.affiche} />
                        <span style={{ fontSize: 15, color: c.muted }}>{prix.unite}</span>
                      </div>
                      {/* Hauteur réservée : la ligne apparaît et disparaît à la
                          bascule, et les cartes ne doivent pas sauter. */}
                      <p style={{ margin: "6px 0 0", minHeight: 21, fontSize: 14.5, color: c.faint }}>
                        {prix.precision ?? " "}
                      </p>
                    </div>

                    {p.tagline ? (
                      <p style={{ margin: 0, color: c.muted, fontSize: 16, textWrap: "pretty" }}>{p.tagline}</p>
                    ) : null}

                    <Faits faits={faitsDe(p)} />

                    {p.features.length > 0 ? (
                      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                        {p.features.map((it) => (
                          <li key={it} style={{ display: "flex", gap: 9, fontSize: 15.5, lineHeight: 1.45 }}>
                            <Coche />
                            <span>{it}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {bouton(p, true)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {gratuits.map((p) => (
          <div
            key={p.id}
            style={{
              marginTop: payants.length > 0 ? 16 : 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "16px 28px",
              padding: "20px 22px",
              background: c.sand,
              border: `1px solid ${c.edge}`,
              borderRadius: 18,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 220, flex: "1 1 260px" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <h2 style={{ margin: 0, fontFamily: f.titre, fontWeight: 600, fontSize: 22 }}>{p.name}</h2>
                <span style={{ fontSize: 15, color: c.muted }}>
                  {p.priceMonthly} {p.perLabel}
                </span>
              </div>
              {p.tagline ? <p style={{ margin: 0, color: c.muted, fontSize: 15.5 }}>{p.tagline}</p> : null}
            </div>
            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: "none",
                display: "flex",
                flexWrap: "wrap",
                gap: "6px 18px",
                flex: "2 1 320px",
                fontSize: 15,
              }}
            >
              {faitsDe(p).map((x) => (
                <li key={x.label} style={{ display: "flex", gap: 8 }}>
                  <Coche />
                  <span>
                    <span style={{ color: c.muted }}>{x.label} · </span>
                    {x.valeur}
                  </span>
                </li>
              ))}
              {p.features.map((it) => (
                <li key={it} style={{ display: "flex", gap: 8 }}>
                  <Coche />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
            <div style={{ flex: "0 0 auto" }}>{bouton(p, false)}</div>
          </div>
        ))}
      </section>

      <section style={{ borderTop: `1px solid ${c.edge}`, background: c.sand }}>
        <div
          style={{
            maxWidth: 1180,
            margin: "0 auto",
            padding: `64px ${GOUTTIERE}`,
            display: "flex",
            flexDirection: "column",
            gap: 26,
          }}
        >
          <h2 style={{ margin: 0, fontFamily: f.affiche, fontWeight: 500, fontSize: 37, letterSpacing: "-0.015em" }}>
            {content.tableTitle}
          </h2>
          <Comparatif plans={plans} content={content} yearly={yearly} etudiant={offre.actif} />
          <p style={{ margin: 0, fontSize: 16, color: c.faint, maxWidth: "62ch" }}>{content.tableNote}</p>
        </div>
      </section>

      <section style={{ borderTop: `1px solid ${c.edge}` }}>
        <div
          style={{
            maxWidth: 820,
            margin: "0 auto",
            padding: `72px ${GOUTTIERE}`,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <h2 style={{ margin: "0 0 18px", fontFamily: f.affiche, fontWeight: 500, fontSize: 37, letterSpacing: "-0.015em" }}>
            {content.faqTitle}
          </h2>
          {content.faq.map((item, i) => (
            <Question key={i} q={item.q} a={item.a} />
          ))}
        </div>
      </section>
    </>
  );
}

/* ─── Morceaux ───────────────────────────────────────────────────────── */

/** Mensuel ou annuel, avec la pastille qui glisse de l'un à l'autre. */
function Periode({
  annuel,
  onChange,
  remise,
}: {
  annuel: boolean;
  onChange: (annuel: boolean) => void;
  remise: number;
}) {
  const sobre = useReducedMotion();
  const options: [string, boolean][] = [
    ["Mensuel", false],
    ["Annuel", true],
  ];
  return (
    <div
      role="group"
      aria-label="Périodicité"
      style={{
        display: "flex",
        gap: 4,
        marginTop: 8,
        padding: 4,
        background: c.sand,
        border: `1px solid ${c.edge}`,
        borderRadius: 99,
      }}
    >
      {options.map(([libelle, valeur]) => {
        const actif = annuel === valeur;
        return (
          <button
            key={libelle}
            type="button"
            aria-pressed={actif}
            onClick={() => onChange(valeur)}
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 18px",
              borderRadius: 99,
              border: "none",
              cursor: "pointer",
              fontSize: 16,
              fontWeight: 600,
              background: actif && sobre ? c.blush : "transparent",
              color: actif ? c.ink : c.muted,
            }}
          >
            {actif && !sobre ? (
              <motion.span
                layoutId="tarifs-periode"
                transition={{ duration: 0.28, ease: DOUX }}
                style={{ position: "absolute", inset: 0, borderRadius: 99, background: c.blush, border: `1px solid ${line(0.14)}` }}
              />
            ) : null}
            <span style={{ position: "relative" }}>{libelle}</span>
            {valeur && remise > 0 ? (
              <span
                style={{
                  position: "relative",
                  padding: "2px 8px",
                  fontSize: 12.5,
                  borderRadius: 99,
                  background: c.greenBg,
                  color: c.greenText,
                }}
              >
                −{remise} %
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Le prix glisse quand il change, au lieu de sauter. */
function Prix({ texte }: { texte: string }) {
  const sobre = useReducedMotion();
  const style: CSSProperties = {
    display: "inline-block",
    fontFamily: f.titre,
    fontWeight: 600,
    fontSize: 42,
    lineHeight: 1.05,
    letterSpacing: "-0.02em",
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  };
  if (sobre) return <span style={style}>{texte}</span>;
  return (
    <span style={{ position: "relative", display: "inline-flex", overflow: "hidden" }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={texte}
          initial={{ y: "70%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-70%", opacity: 0 }}
          transition={{ duration: 0.26, ease: DOUX }}
          style={style}
        >
          {texte}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Faits({ faits }: { faits: { label: string; valeur: string }[] }) {
  if (faits.length === 0) return null;
  return (
    // Des rangées en flex plutôt qu'une grille : sur mobile, globals.css
    // ramène toute grille en ligne du site à une colonne, et chaque valeur
    // tombait sous son libellé.
    <dl
      style={{
        margin: 0,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        padding: "14px 0",
        borderTop: `1px solid ${line(0.1)}`,
        borderBottom: `1px solid ${line(0.1)}`,
        fontSize: 15,
      }}
    >
      {faits.map((x) => (
        <Fait key={x.label} label={x.label} valeur={x.valeur} />
      ))}
    </dl>
  );
}

function Fait({ label, valeur }: { label: string; valeur: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 14 }}>
      <dt style={{ color: c.muted }}>{label}</dt>
      <dd style={{ margin: 0, textAlign: "right", fontWeight: 600 }}>{valeur}</dd>
    </div>
  );
}

function Coche() {
  return (
    <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" style={{ flex: "none", marginTop: 3 }}>
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke={c.accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Le tableau comparatif.
 *
 * Les lignes chiffrées viennent des forfaits eux-mêmes : retapées à la main,
 * elles annonçaient encore « 6 fois Free » quand le forfait n'en donnait plus
 * que trois. Les lignes qualitatives restent dans le texte de la page, et se
 * rangent par nom de forfait plutôt que par position, pour qu'un forfait
 * ajouté ou retiré ne décale pas toutes les colonnes.
 */
function Comparatif({
  plans,
  content,
  yearly,
  etudiant,
}: {
  plans: PublicPlan[];
  content: TarifsContent;
  yearly: boolean;
  etudiant: boolean;
}) {
  const colonne = new Map(content.tableHead.filter(Boolean).map((nom, i) => [nom.trim().toLowerCase(), i]));
  const lignes: { label: string; valeurs: ReactNode[] }[] = [
    {
      label: yearly ? "Prix à l'année" : "Prix",
      valeurs: plans.map((p) =>
        yearly && p.priceYearly !== null ? `${p.priceYearly} / mois` : p.free ? p.priceMonthly : `${p.priceMonthly} / mois`,
      ),
    },
    { label: "Volume d'usage", valeurs: plans.map((p) => p.volume ?? "–") },
    { label: "Images par semaine", valeurs: plans.map((p) => (p.images > 0 ? String(p.images) : "–")) },
    { label: "PinBot", valeurs: plans.map((p) => (p.pinbot ? "Oui" : "Non")) },
    {
      label: "Ordinateur de PinBot",
      valeurs: plans.map((p) => (p.heuresOrdinateur > 0 ? `${p.heuresOrdinateur} h / mois` : "–")),
    },
    ...(etudiant
      ? [{ label: "Tarif étudiant", valeurs: plans.map((p) => (p.etudiantEligible ? "Oui" : "Non")) }]
      : []),
    ...content.tableRows.map((r) => ({
      label: r.label,
      valeurs: plans.map((p) => {
        const i = colonne.get(p.name.trim().toLowerCase());
        return i === undefined ? "–" : (r.values[i] ?? "–");
      }),
    })),
  ];

  const cellule = (v: ReactNode) => {
    if (v === "Oui") return <span aria-label="Oui"><Coche /></span>;
    if (v === "Non" || v === "–") return <span aria-label="Non" style={{ color: c.faint }}>–</span>;
    return v;
  };

  const premiere: CSSProperties = {
    position: "sticky",
    left: 0,
    zIndex: 1,
    textAlign: "left",
    fontWeight: 600,
    background: c.card,
    minWidth: 180,
  };

  return (
    // Au-delà de quelques forfaits, le tableau défile dans son cadre, la
    // colonne des libellés restant en place pour qu'on sache ce qu'on lit.
    <div style={{ width: "100%", overflowX: "auto", border: `1px solid ${c.edge}`, borderRadius: 14, background: c.card }}>
      <table style={{ width: "100%", minWidth: 180 + plans.length * 120, borderCollapse: "collapse", fontSize: 15.5 }}>
        <thead>
          <tr>
            <th scope="col" style={{ ...premiere, padding: "14px 16px", background: c.blush }}>
              <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Critère</span>
            </th>
            {plans.map((p) => (
              <th
                key={p.id}
                scope="col"
                style={{
                  padding: "14px 16px",
                  textAlign: "center",
                  fontWeight: 600,
                  background: c.blush,
                  color: c.ink,
                  borderLeft: `1px solid ${line(0.08)}`,
                }}
              >
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.label}>
              <th scope="row" style={{ ...premiere, padding: "13px 16px", borderTop: `1px solid ${line(0.1)}` }}>
                {l.label}
              </th>
              {l.valeurs.map((v, i) => (
                <td
                  key={plans[i].id}
                  style={{
                    padding: "13px 16px",
                    textAlign: "center",
                    borderTop: `1px solid ${line(0.1)}`,
                    borderLeft: `1px solid ${line(0.08)}`,
                    background: plans[i].highlighted ? line(0.03) : "transparent",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {cellule(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Une question de la FAQ, repliée. La réponse reste dans la page pour les moteurs. */
function Question({ q, a }: { q: string; a: string }) {
  const [ouvert, setOuvert] = useState(false);
  const sobre = useReducedMotion();
  return (
    <div style={{ borderTop: `1px solid ${line(0.14)}` }}>
      <h3 style={{ margin: 0 }}>
        <button
          type="button"
          aria-expanded={ouvert}
          onClick={() => setOuvert((o) => !o)}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "20px 0",
            background: "transparent",
            border: "none",
            color: c.ink,
            cursor: "pointer",
            textAlign: "left",
            fontFamily: f.titre,
            fontWeight: 500,
            fontSize: 20,
          }}
        >
          {q}
          <motion.span
            aria-hidden
            animate={{ rotate: ouvert ? 45 : 0 }}
            transition={sobre ? { duration: 0 } : { duration: 0.2, ease: DOUX }}
            style={{ flex: "none", fontSize: 22, lineHeight: 1, color: c.muted }}
          >
            +
          </motion.span>
        </button>
      </h3>
      <motion.div
        initial={false}
        animate={{ height: ouvert ? "auto" : 0, opacity: ouvert ? 1 : 0 }}
        transition={sobre ? { duration: 0 } : { duration: 0.26, ease: DOUX }}
        aria-hidden={!ouvert}
        style={{ overflow: "hidden" }}
      >
        <p style={{ margin: 0, padding: "0 0 20px", color: c.muted, textWrap: "pretty", maxWidth: "64ch" }}>{a}</p>
      </motion.div>
    </div>
  );
}
