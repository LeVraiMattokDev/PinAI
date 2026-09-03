"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton, HLink } from "@/components/ui/interactive";
import { formatPrice } from "@/lib/format";
import { prixRemise } from "@/lib/remise";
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
};

export type OffrePublique = {
  actif: boolean;
  remise: number;
  titre: string;
  texte: string;
  bouton: string;
  note: string;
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
}: {
  plans: PublicPlan[];
  content: TarifsContent;
  isAuthenticated: boolean;
  currentPlanId: string | null;
  /** Le tarif étudiant, tel que la console l'a réglé. */
  offre: OffrePublique;
}) {
  const router = useRouter();
  const [yearly, setYearly] = useState(false);
  const [etudiant, setEtudiant] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function subscribe(planId: string) {
    setBusy(planId);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          interval: yearly ? "year" : "month",
          etudiant,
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

  // La remise ne s'applique qu'à ce qui se paie : un forfait gratuit remisé
  // afficherait « 0 EUR au lieu de 0 EUR ».
  const remiser = (centimes: number, devise: string) =>
    etudiant && offre.actif && centimes > 0
      ? formatPrice(prixRemise(centimes, offre.remise), devise)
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
            fontSize: 56,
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
              onClick={() => setYearly(false)}
              style={{
                padding: "7px 16px",
                borderRadius: 99,
                border: "none",
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 600,
                background: yearly ? "transparent" : c.card,
                color: c.ink,
              }}
            >
              Mensuel
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              style={{
                padding: "7px 16px",
                borderRadius: 99,
                border: "none",
                cursor: "pointer",
                fontSize: 14,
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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 20,
              padding: "20px 24px",
              background: c.blush,
              border: `2px solid ${c.ink}`,
              borderRadius: 16,
              boxShadow: `4px 4px 0 ${c.ink}`,
            }}
          >
            {/* Un plancher plutôt que `min-width: 0` : sur un téléphone, la
                colonne de texte pousse le bouton à la ligne au lieu de se
                laisser écraser à côté de lui. */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
                flex: 1,
                minWidth: 220,
              }}
            >
              <span style={{ fontFamily: f.serif, fontSize: 21 }}>
                {offre.titre}
              </span>
              <span style={{ fontSize: 15, textWrap: "pretty" }}>
                {offre.texte.replace("{remise}", String(offre.remise))}
              </span>
              {offre.note ? (
                <span
                  style={{ fontSize: 12.5, color: c.muted, textWrap: "pretty" }}
                >
                  {offre.note}
                </span>
              ) : null}
            </div>

            {/* Une bascule plutôt qu'un code à saisir : le prix change sous
                les yeux, et la remise part avec la souscription sans que
                personne n'ait à recopier quoi que ce soit. */}
            <HButton
              onClick={() => setEtudiant((v) => !v)}
              aria-pressed={etudiant}
              style={{
                flex: "none",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 16px",
                background: etudiant ? c.accent : c.card,
                color: etudiant ? c.card : c.ink,
                border: `2px solid ${c.ink}`,
                borderRadius: 11,
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 600,
              }}
              hover={{ background: etudiant ? c.accentHover : c.sand }}
            >
              <span
                style={{
                  width: 15,
                  height: 15,
                  flex: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: etudiant ? c.card : "transparent",
                  border: `1.5px solid ${etudiant ? c.card : c.ink}`,
                  borderRadius: 4,
                  color: c.accent,
                  fontSize: 11,
                  lineHeight: 1,
                }}
              >
                {etudiant ? "✓" : ""}
              </span>
              {offre.bouton}
            </HButton>
          </div>
        </section>
      ) : null}

      <section
        style={{ maxWidth: 1120, margin: "0 auto", padding: "0 40px 76px" }}
      >
        {etudiant && offre.actif ? (
          <p
            style={{
              margin: "0 0 18px",
              fontSize: 14,
              color: c.muted,
              textAlign: "center",
            }}
          >
            Prix affichés avec la remise étudiante de {offre.remise} %. Elle
            s&apos;applique aussi aux renouvellements.
          </p>
        ) : null}
        {error ? (
          <p
            style={{
              margin: "0 0 18px",
              padding: "12px 16px",
              background: c.redBg,
              border: `1.5px solid ${c.red}`,
              borderRadius: 12,
              fontSize: 14,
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
              fontSize: 15,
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
              alignItems: "start",
            }}
          >
            {plans.map((p) => {
              const showYearly = yearly && p.priceYearly !== null;
              const remisePlan = remiser(
                (showYearly ? p.priceYearlyCents : p.priceMonthlyCents) ?? 0,
                p.currency,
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
                    <span style={{ fontFamily: f.serif, fontSize: 24 }}>
                      {p.name}
                    </span>
                    {p.badge ? (
                      <span
                        style={{
                          padding: "4px 10px",
                          fontSize: 11.5,
                          fontWeight: 600,
                          background: c.accent,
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
                          fontSize: 19,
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
                        fontSize: 44,
                        lineHeight: 1,
                        whiteSpace: "nowrap",
                        flex: "none",
                      }}
                    >
                      {remisePlan ?? (showYearly ? p.priceYearly : p.priceMonthly)}
                    </span>
                    <span style={{ fontSize: 14, color: c.muted }}>
                      {showYearly
                        ? (p.perLabelYearly ?? p.perLabel)
                        : p.perLabel}
                    </span>
                  </div>
                  {p.tagline ? (
                    <p style={{ margin: 0, color: c.muted, fontSize: 15 }}>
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
                          style={{ display: "flex", gap: 9, fontSize: 14.5 }}
                        >
                          <span style={{ color: c.accent }}>–</span>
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
                        background: p.highlighted ? c.accent : c.card,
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
                      onClick={() => subscribe(p.id)}
                      style={{
                        marginTop: "auto",
                        padding: "11px 18px",
                        background: p.highlighted ? c.accent : c.card,
                        color: p.highlighted ? c.card : c.ink,
                        border: `2px solid ${c.ink}`,
                        borderRadius: 11,
                        fontWeight: 600,
                        cursor: busy ? "wait" : "pointer",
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
              fontSize: 34,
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
                    fontSize: 14.5,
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
              fontSize: 14,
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
              fontSize: 34,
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
                  fontSize: 21,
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
