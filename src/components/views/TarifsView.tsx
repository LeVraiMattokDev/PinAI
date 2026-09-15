"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  EncadreEtudiant,
  type EtatDemande,
  type OffrePublique,
} from "@/components/tarifs/EncadreEtudiant";
import { HButton, HLink } from "@/components/ui/interactive";
import { formatPrice } from "@/lib/format";
import { prixRemise, remiseEtudianteApplicable } from "@/lib/remise";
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

  /*
   * Le tableau comparatif est une grille : si une ligne n'a pas exactement le
   * nombre de colonnes annoncé, tout ce qui suit se décale et déborde sur la
   * ligne d'après. C'est ce qui arrive dès qu'on ajoute un forfait, parce que
   * l'en-tête et les lignes se saisissent séparément dans la console.
   *
   * On ne fait donc plus confiance à la saisie : la largeur se déduit du
   * contenu, chaque ligne est ramenée à cette largeur, et la première cellule
   * de l'en-tête, celle qui coiffe la colonne des intitulés, est remise si
   * elle manque, plutot que de servir de nom de forfait.
   */
  const nbValeurs = Math.max(
    1,
    ...content.tableRows.map((r) => r.values.length),
  );
  const tete =
    content.tableHead.length === nbValeurs
      ? ["", ...content.tableHead]
      : content.tableHead;
  const colonnes = Math.max(nbValeurs + 1, tete.length);
  const aLaLargeur = (cellules: string[]) =>
    Array.from({ length: colonnes }, (_, i) => cellules[i] ?? "");

  const rows = content.tableRows.map((r) => aLaLargeur([r.label, ...r.values]));
  const cells = [aLaLargeur(tete), ...rows].flatMap((row, ri) =>
    row.map((v, ci) => ({
      key: `${ri}-${ci}`,
      v: v || " ",
      top: ri === 0 ? "none" : `1.5px solid ${line(0.2)}`,
      left: ci === 0 ? "none" : `1.5px solid ${line(0.2)}`,
      weight: ri === 0 || ci === 0 ? 600 : 400,
      color: v === "–" ? "#A0917F" : c.ink,
      bg: ri === 0 ? c.blush : "transparent",
    })),
  );

  return (
    <>
      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "68px 40px 40px",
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
            fontFamily: f.serif,
            fontWeight: 500,
            fontSize: 59,
            lineHeight: 1.1,
            letterSpacing: "-0.02em",
          }}
        >
          {content.title}
        </h1>
        <p
          style={{
            margin: 0,
            maxWidth: "52ch",
            fontSize: 18.5,
            color: c.muted,
            textWrap: "pretty",
          }}
        >
          {content.intro}
        </p>
        {hasYearly ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 8,
              padding: 5,
              background: c.sand,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 99,
            }}
          >
            <button
              type="button"
              onClick={() => choisirAnnuel(false)}
              style={{
                padding: "7px 16px",
                borderRadius: 99,
                border: "none",
                cursor: "pointer",
                fontSize: 16,
                fontWeight: 600,
                background: yearly ? "transparent" : c.card,
                color: c.ink,
              }}
            >
              Mensuel
            </button>
            <button
              type="button"
              onClick={() => choisirAnnuel(true)}
              style={{
                padding: "7px 16px",
                borderRadius: 99,
                border: "none",
                cursor: "pointer",
                fontSize: 16,
                fontWeight: 600,
                background: yearly ? c.card : "transparent",
                color: c.ink,
              }}
            >
              Annuel
            </button>
          </div>
        ) : null}
      </section>

      {offre.actif ? (
        <section
          style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 26px" }}
        >
          <EncadreEtudiant
            offre={offre}
            etat={demande}
            motif={motifRefus}
            fin={finDroit}
            forfaits={plans
              .filter((p) => p.etudiantEligible)
              .map((p) => p.name)}
            connecte={isAuthenticated}
            applique={etudiant}
            onBascule={choisirEtudiant}
          />
        </section>
      ) : null}

      <section
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 76px" }}
      >
        {remiseActive ? (
          <p
            style={{
              margin: "0 0 18px",
              fontSize: 16,
              color: c.muted,
              textAlign: "center",
            }}
          >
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
          <p
            style={{
              margin: 0,
              textAlign: "center",
              color: c.faint,
              fontSize: 17,
            }}
          >
            Aucun forfait publié pour l&apos;instant.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${Math.min(plans.length, 3)},1fr)`,
              gap: 22,
              /*
               * Toutes les cartes à la même taille, y compris d'une rangée à
               * l'autre.
               *
               * `alignItems: "start"` laissait chaque carte se tailler à son
               * contenu : Free tenait en trois lignes, Pro en sept, et la
               * grille donnait cinq blocs de hauteurs différentes dont les
               * boutons ne s'alignaient sur rien. Le défaut `stretch` égalise
               * au sein d'une rangée ; `gridAutoRows: 1fr` égalise aussi les
               * rangées entre elles, ce qu'il faut ici puisque cinq forfaits
               * sur trois colonnes en occupent deux.
               */
              gridAutoRows: "1fr",
            }}
          >
            {plans.map((p) => {
              const showYearly = yearly && p.priceYearly !== null;
              const remisePlan = remiser(
                p,
                (showYearly ? p.priceYearlyCents : p.priceMonthlyCents) ?? 0,
              );
              return (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: "28px 26px",
                    background: p.highlighted ? c.blush : c.card,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 16,
                    boxShadow: p.highlighted ? `5px 5px 0 ${c.ink}` : "none",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <span style={{ fontFamily: f.serif, fontSize: 26 }}>
                      {p.name}
                    </span>
                    {p.badge ? (
                      <span
                        style={{
                          padding: "4px 10px",
                          fontSize: 13,
                          fontWeight: 600,
                          background: c.accentDeep,
                          color: c.card,
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: 99,
                        }}
                      >
                        {p.badge}
                      </span>
                    ) : null}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: 6,
                      flexWrap: "wrap",
                    }}
                  >
                    {remisePlan ? (
                      <span
                        style={{
                          fontSize: 21,
                          color: c.faint,
                          textDecoration: "line-through",
                          flex: "none",
                        }}
                      >
                        {showYearly ? p.priceYearly : p.priceMonthly}
                      </span>
                    ) : null}
                    <span
                      style={{
                        fontFamily: f.serif,
                        fontSize: 47,
                        lineHeight: 1,
                        whiteSpace: "nowrap",
                        flex: "none",
                      }}
                    >
                      {remisePlan ?? (showYearly ? p.priceYearly : p.priceMonthly)}
                    </span>
                    <span style={{ fontSize: 16, color: c.muted }}>
                      {showYearly
                        ? (p.perLabelYearly ?? p.perLabel)
                        : p.perLabel}
                    </span>
                  </div>
                  {p.tagline ? (
                    <p style={{ margin: 0, color: c.muted, fontSize: 17 }}>
                      {p.tagline}
                    </p>
                  ) : null}
                  {p.features.length > 0 ? (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        paddingTop: 4,
                        borderTop: `1.5px solid ${line(0.2)}`,
                      }}
                    >
                      {p.features.map((it) => (
                        <div
                          key={it}
                          style={{ display: "flex", gap: 9, fontSize: 16.5 }}
                        >
                          <span style={{ color: c.accentDeep }}>–</span>
                          <span>{it}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {p.id === currentPlanId ? (
                    <div
                      style={{
                        marginTop: "auto",
                        textAlign: "center",
                        padding: "11px 18px",
                        background: c.sand,
                        color: c.muted,
                        border: `2px solid ${line(0.35)}`,
                        borderRadius: 11,
                        fontWeight: 600,
                      }}
                    >
                      Votre forfait actuel
                    </div>
                  ) : !isAuthenticated ? (
                    <HLink
                      href={`/connexion?mode=signup&next=${encodeURIComponent("/tarifs")}`}
                      style={{
                        marginTop: "auto",
                        textAlign: "center",
                        padding: "11px 18px",
                        background: p.highlighted ? c.accentDeep : c.card,
                        color: p.highlighted ? c.card : c.ink,
                        border: `2px solid ${c.ink}`,
                        borderRadius: 11,
                        fontWeight: 600,
                      }}
                      hover={{ background: c.accentHover, color: c.card }}
                    >
                      Choisir {p.name}
                    </HLink>
                  ) : p.purchasable || p.free ? (
                    <HButton
                      onClick={() => subscribe(p)}
                      disabled={!!busy}
                      style={{
                        marginTop: "auto",
                        padding: "11px 18px",
                        background: p.highlighted ? c.accentDeep : c.card,
                        color: p.highlighted ? c.card : c.ink,
                        border: `2px solid ${c.ink}`,
                        borderRadius: 11,
                        fontWeight: 600,
                        cursor: busy ? "wait" : "pointer",
                        opacity: busy && busy !== p.id ? .6 : 1,
                      }}
                      hover={{ background: c.accentHover, color: c.card }}
                    >
                      {busy === p.id
                        ? "Redirection…"
                        : p.free
                          ? `Passer à ${p.name}`
                          : `Choisir ${p.name}`}
                    </HButton>
                  ) : (
                    <HLink
                      href="/contact"
                      style={{
                        marginTop: "auto",
                        textAlign: "center",
                        padding: "11px 18px",
                        background: c.card,
                        color: c.ink,
                        border: `2px solid ${c.ink}`,
                        borderRadius: 11,
                        fontWeight: 600,
                      }}
                      hover={{ background: c.blush }}
                    >
                      Nous écrire
                    </HLink>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}`, background: c.sand }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "64px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 26,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 37,
              letterSpacing: "-0.015em",
            }}
          >
            {content.tableTitle}
          </h2>
          {/*
            Au-delà de trois forfaits, la grille ne tient plus dans la page :
            elle défile dans son propre cadre plutôt que d'écraser les colonnes
            ou de pousser le corps du document vers la droite.
          */}
          <div style={{ width: "100%", overflowX: "auto" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${colonnes},minmax(150px,1fr))`,
                minWidth: colonnes > 4 ? colonnes * 150 : undefined,
                gap: 0,
                border: `2px solid ${c.ink}`,
                borderRadius: 14,
                overflow: "hidden",
                background: c.card,
              }}
            >
              {cells.map((cell) => (
                <div
                  key={cell.key}
                  style={{
                    padding: "14px 16px",
                    fontSize: 16.5,
                    borderTop: cell.top,
                    borderLeft: cell.left,
                    fontWeight: cell.weight,
                    color: cell.color,
                    background: cell.bg,
                  }}
                >
                  {cell.v}
                </div>
              ))}
            </div>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 16,
              color: c.faint,
              maxWidth: "60ch",
            }}
          >
            {content.tableNote}
          </p>
        </div>
      </section>

      <section style={{ borderTop: `2px solid ${c.ink}` }}>
        <div
          style={{
            maxWidth: 820,
            margin: "0 auto",
            padding: "72px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <h2
            style={{
              margin: "0 0 18px",
              fontFamily: f.serif,
              fontWeight: 500,
              fontSize: 37,
              letterSpacing: "-0.015em",
            }}
          >
            {content.faqTitle}
          </h2>
          {content.faq.map((item, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                padding: "20px 0",
                borderTop: `1.5px solid ${line(0.25)}`,
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontFamily: f.serif,
                  fontWeight: 500,
                  fontSize: 23,
                }}
              >
                {item.q}
              </h3>
              <p style={{ margin: 0, color: c.muted, textWrap: "pretty" }}>
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
