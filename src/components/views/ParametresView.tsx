"use client";

import { useState } from "react";
import Link from "next/link";
import { HButton, HLink } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { c, f, line } from "@/lib/theme";

/**
 * Paramètres du compte, portés depuis PinAI Parametres.dc.html.
 *
 * La maquette contenait une branche « Tableaux » sans onglet correspondant :
 * elle n'est pas reprise. Un onglet « Mémoire » sera ajouté ici quand la
 * mémoire persistante sera branchée sur la base.
 */

const TABS = [
  { key: "account", label: "Compte", title: "Compte", sub: "Identité, langue et sécurité" },
  { key: "billing", label: "Abonnement", title: "Abonnement", sub: "Forfait, quota et factures" },
  {
    key: "privacy",
    label: "Confidentialité",
    title: "Confidentialité",
    sub: "Ce que PinAI conserve et pour combien de temps",
  },
  { key: "notifs", label: "Notifications", title: "Notifications", sub: "E-mails et alertes de quota" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

type Row =
  | { kind: "input"; field: FieldKey; label: string; hint?: string }
  | { kind: "toggle"; toggle: ToggleKey; label: string; hint?: string }
  | { kind: "action"; label: string; hint?: string; action: string; primary?: boolean };

type Block = { title: string; note?: string; rows: Row[] };

type FieldKey = "name" | "email" | "lang";
type ToggleKey =
  | "twofa"
  | "history"
  | "improve"
  | "quota80"
  | "quota95"
  | "weekly"
  | "incidents";

const INVOICES = [
  { date: "14 septembre 2026", ref: "PIN-2026-0914", amount: "12,00 €" },
  { date: "14 août 2026", ref: "PIN-2026-0814", amount: "12,00 €" },
  { date: "14 juillet 2026", ref: "PIN-2026-0714", amount: "12,00 €" },
  { date: "14 juin 2026", ref: "PIN-2026-0614", amount: "12,00 €" },
];

const BLOCKS: Record<TabKey, Block[]> = {
  account: [
    {
      title: "Identité",
      rows: [
        { kind: "input", field: "name", label: "Nom affiché" },
        {
          kind: "input",
          field: "email",
          label: "Adresse e-mail",
          hint: "Utilisée pour la connexion et les factures",
        },
        { kind: "input", field: "lang", label: "Langue de l'interface" },
      ],
    },
    {
      title: "Sécurité",
      rows: [
        {
          kind: "action",
          label: "Mot de passe",
          hint: "Modifié il y a 4 mois",
          action: "Changer",
        },
        {
          kind: "toggle",
          toggle: "twofa",
          label: "Double authentification",
          hint: "Application d'authentification",
        },
        {
          kind: "action",
          label: "Appareils connectés",
          hint: "3 sessions actives",
          action: "Gérer",
        },
      ],
    },
  ],
  billing: [],
  privacy: [
    {
      title: "Données",
      rows: [
        {
          kind: "toggle",
          toggle: "history",
          label: "Conserver l'historique des conversations",
          hint: "Sans cela, chaque conversation est effacée à la fermeture",
        },
        {
          kind: "toggle",
          toggle: "improve",
          label: "Autoriser l'analyse anonyme des usages",
          hint: "Statistiques agrégées, jamais le contenu des pins",
        },
        {
          kind: "action",
          label: "Exporter mes données",
          hint: "Archive JSON envoyée par e-mail",
          action: "Demander",
        },
        {
          kind: "action",
          label: "Journal des accès",
          hint: "Qui a consulté quoi, sur 90 jours",
          action: "Consulter",
        },
      ],
    },
  ],
  notifs: [
    {
      title: "Alertes de quota",
      rows: [
        { kind: "toggle", toggle: "quota80", label: "Prévenir à 80 % du quota" },
        { kind: "toggle", toggle: "quota95", label: "Prévenir à 95 % du quota" },
      ],
    },
    {
      title: "E-mails",
      rows: [
        {
          kind: "toggle",
          toggle: "weekly",
          label: "Résumé hebdomadaire de l'activité",
        },
        {
          kind: "toggle",
          toggle: "incidents",
          label: "Incidents et maintenances",
          hint: "Recommandé si vous utilisez l'API",
        },
      ],
    },
  ],
};

export function ParametresView() {
  const [tab, setTab] = useState<TabKey>("account");
  const [saved, setSaved] = useState(false);
  const [fields, setFields] = useState<Record<FieldKey, string>>({
    name: "Camille Moreau",
    email: "camille@atelier-cm.ch",
    lang: "Français",
  });
  const [toggles, setToggles] = useState<Record<ToggleKey, boolean>>({
    twofa: true,
    history: true,
    improve: false,
    quota80: true,
    quota95: true,
    weekly: false,
    incidents: true,
  });

  const current = TABS.find((t) => t.key === tab) ?? TABS[0];

  const onSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        minHeight: 700,
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 15,
        lineHeight: 1.55,
        overflow: "hidden",
      }}
    >
      <aside
        style={{
          width: 250,
          flex: "none",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          padding: "20px 16px",
          background: c.sand,
          borderRight: `2px solid ${c.ink}`,
        }}
      >
        <Link
          href="/chat"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 4px",
          }}
        >
          <LogoMark size={32} />
          <span style={{ fontFamily: f.serif, fontSize: 20 }}>PinAI</span>
        </Link>
        <Link
          href="/chat"
          style={{ fontSize: 13.5, color: c.faint, padding: "0 4px" }}
        >
          ← Retour aux conversations
        </Link>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: c.faint,
              padding: "0 6px 4px",
            }}
          >
            Paramètres
          </span>
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 9,
                cursor: "pointer",
                fontSize: 14.5,
                fontWeight: t.key === tab ? 600 : 400,
                background: t.key === tab ? c.blush : "transparent",
                border: `1.5px solid ${t.key === tab ? c.ink : "transparent"}`,
                color: c.ink,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: "auto",
            display: "flex",
            alignItems: "center",
            gap: 10,
            paddingTop: 14,
            borderTop: `1.5px solid ${line(0.18)}`,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              flex: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: c.clay,
              border: `1.5px solid ${c.ink}`,
              borderRadius: "50%",
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            CM
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 500 }}>
              Camille Moreau
            </span>
            <span style={{ fontSize: 11.5, color: c.faint }}>
              Forfait Atelier
            </span>
          </div>
        </div>
      </aside>

      <main
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "16px 30px",
            borderBottom: `2px solid ${c.ink}`,
            flex: "none",
          }}
        >
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}
          >
            <span style={{ fontFamily: f.serif, fontSize: 22 }}>
              {current.title}
            </span>
            <span style={{ fontSize: 12.5, color: c.faint }}>
              {current.sub}
            </span>
          </div>
          <HButton
            onClick={onSave}
            style={{
              padding: "9px 18px",
              background: c.accent,
              color: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 10,
              boxShadow: `3px 3px 0 ${c.ink}`,
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
            hover={{ background: c.accentHover }}
          >
            {saved ? "Enregistré ✓" : "Enregistrer"}
          </HButton>
        </header>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "26px 30px 46px",
          }}
        >
          <div
            style={{
              maxWidth: 760,
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            {tab === "billing" ? (
              <>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: "24px 26px",
                    background: c.blush,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 16,
                    boxShadow: `4px 4px 0 ${c.ink}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 20,
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                      }}
                    >
                      <span style={{ fontSize: 12.5, color: c.muted }}>
                        Forfait actuel
                      </span>
                      <span
                        style={{
                          fontFamily: f.serif,
                          fontSize: 30,
                          lineHeight: 1.1,
                        }}
                      >
                        Atelier · 12 € / mois
                      </span>
                      <span style={{ fontSize: 13.5, color: c.muted }}>
                        Prochaine facture le 14 octobre 2026
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 9 }}>
                      <HLink
                        href="/tarifs"
                        style={{
                          padding: "9px 16px",
                          background: c.card,
                          border: `2px solid ${c.ink}`,
                          borderRadius: 10,
                          fontSize: 14,
                          fontWeight: 600,
                        }}
                        hover={{ background: c.paper }}
                      >
                        Changer de forfait
                      </HLink>
                      <HButton
                        style={{
                          padding: "9px 16px",
                          background: "transparent",
                          border: `1.5px solid ${line(0.4)}`,
                          borderRadius: 10,
                          fontSize: 14,
                          cursor: "pointer",
                          color: c.muted,
                        }}
                        hover={{ borderColor: c.ink, color: c.ink }}
                      >
                        Résilier
                      </HButton>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 7,
                      paddingTop: 14,
                      borderTop: `1.5px solid ${line(0.25)}`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 13.5,
                      }}
                    >
                      <span>Quota du mois</span>
                      <span style={{ fontFamily: f.mono }}>64 % utilisés</span>
                    </div>
                    <div
                      style={{
                        height: 10,
                        border: `2px solid ${c.ink}`,
                        borderRadius: 99,
                        background: c.card,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: "64%",
                          background: c.accent,
                        }}
                      />
                    </div>
                    <span style={{ fontSize: 12.5, color: c.muted }}>
                      Remise à zéro le 14 octobre. Un message en réflexion
                      approfondie compte pour trois.
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    background: c.card,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 16,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      padding: "14px 20px",
                      borderBottom: `2px solid ${c.ink}`,
                      background: c.sand,
                      fontFamily: f.serif,
                      fontSize: 19,
                    }}
                  >
                    Factures
                  </div>
                  {INVOICES.map((i) => (
                    <div
                      key={i.ref}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.2fr 1fr 1fr auto",
                        gap: 12,
                        alignItems: "center",
                        padding: "12px 20px",
                        borderBottom: `1.5px solid ${line(0.14)}`,
                        fontSize: 14,
                      }}
                    >
                      <span>{i.date}</span>
                      <span
                        style={{
                          fontFamily: f.mono,
                          fontSize: 13,
                          color: c.muted,
                        }}
                      >
                        {i.ref}
                      </span>
                      <span>{i.amount}</span>
                      <a
                        href="#"
                        style={{
                          fontSize: 13.5,
                          color: c.accent,
                          fontWeight: 600,
                        }}
                      >
                        PDF
                      </a>
                    </div>
                  ))}
                </div>
              </>
            ) : null}

            {BLOCKS[tab].map((b) => (
              <div
                key={b.title}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  background: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 16,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                    padding: "16px 22px",
                    borderBottom: `2px solid ${c.ink}`,
                    background: c.sand,
                  }}
                >
                  <span style={{ fontFamily: f.serif, fontSize: 20 }}>
                    {b.title}
                  </span>
                  {b.note ? (
                    <span style={{ fontSize: 13, color: c.muted }}>
                      {b.note}
                    </span>
                  ) : null}
                </div>
                {b.rows.map((r) => (
                  <div
                    key={r.label}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 20,
                      padding: "15px 22px",
                      borderBottom: `1.5px solid ${line(0.14)}`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        lineHeight: 1.4,
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      <span style={{ fontSize: 14.5, fontWeight: 500 }}>
                        {r.label}
                      </span>
                      {r.hint ? (
                        <span
                          style={{
                            fontSize: 12.5,
                            color: c.faint,
                            textWrap: "pretty",
                          }}
                        >
                          {r.hint}
                        </span>
                      ) : null}
                    </div>

                    {r.kind === "input" ? (
                      <input
                        value={fields[r.field]}
                        aria-label={r.label}
                        onChange={(e) =>
                          setFields((prev) => ({
                            ...prev,
                            [r.field]: e.target.value,
                          }))
                        }
                        style={{
                          width: 280,
                          padding: "9px 12px",
                          background: c.paper,
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: 9,
                          fontSize: 14.5,
                          color: c.ink,
                          outline: "none",
                        }}
                      />
                    ) : null}

                    {r.kind === "toggle" ? (
                      <button
                        type="button"
                        aria-label={r.label}
                        aria-pressed={toggles[r.toggle]}
                        onClick={() =>
                          setToggles((prev) => ({
                            ...prev,
                            [r.toggle]: !prev[r.toggle],
                          }))
                        }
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
                          justifyContent: toggles[r.toggle]
                            ? "flex-end"
                            : "flex-start",
                          background: toggles[r.toggle] ? c.accent : c.clay,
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
                    ) : null}

                    {r.kind === "action" ? (
                      <HButton
                        style={{
                          flex: "none",
                          padding: "8px 14px",
                          fontSize: 13.5,
                          fontWeight: 600,
                          background: r.primary ? c.blush : c.card,
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: 9,
                          cursor: "pointer",
                          color: c.ink,
                        }}
                        hover={{ background: c.blush }}
                      >
                        {r.action}
                      </HButton>
                    ) : null}
                  </div>
                ))}
              </div>
            ))}

            {tab === "account" ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  padding: "20px 22px",
                  background: c.card,
                  border: `2px solid ${c.red}`,
                  borderRadius: 16,
                }}
              >
                <div
                  style={{ display: "flex", flexDirection: "column", flex: 1 }}
                >
                  <span style={{ fontSize: 15, fontWeight: 600 }}>
                    Supprimer le compte
                  </span>
                  <span
                    style={{
                      fontSize: 13,
                      color: c.muted,
                      textWrap: "pretty",
                    }}
                  >
                    Vos tableaux sont désindexés sous 24 h et tout est effacé
                    sous 30 jours. Action irréversible.
                  </span>
                </div>
                <HButton
                  style={{
                    flex: "none",
                    padding: "9px 16px",
                    fontSize: 14,
                    fontWeight: 600,
                    background: c.redBg,
                    border: `2px solid ${c.red}`,
                    borderRadius: 10,
                    cursor: "pointer",
                    color: c.ink,
                  }}
                  hover={{ background: "#E9BCB0" }}
                >
                  Supprimer
                </HButton>
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
