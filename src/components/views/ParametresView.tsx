"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  AppareilsConnectes,
  type AppareilAffiche,
} from "@/components/parametres/AppareilsConnectes";
import { ImportMemoire } from "@/components/parametres/ImportMemoire";
import { HButton, HLink } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { c, f, line } from "@/lib/theme";

/**
 * Paramètres du compte, portés depuis PinAI Parametres.dc.html.
 *
 * L'onglet « Mémoire » est un ajout aux maquettes : il donne accès à ce que
 * PinAI retient de l'utilisateur, et permet de l'effacer.
 */

export type SettingsMemory = {
  id: string;
  content: string;
  source: "AI" | "USER";
  meta: string;
};

const TABS = [
  {
    key: "account",
    label: "Compte",
    title: "Compte",
    sub: "Identité, langue et sécurité",
  },
  {
    key: "memory",
    label: "Mémoire",
    title: "Mémoire",
    sub: "Ce que PinAI retient de vous d'une conversation à l'autre",
  },
  {
    key: "billing",
    label: "Abonnement",
    title: "Abonnement",
    sub: "Forfait, quota et factures",
  },
  {
    key: "privacy",
    label: "Confidentialité",
    title: "Confidentialité",
    sub: "Ce que PinAI conserve et pour combien de temps",
  },
  {
    key: "notifs",
    label: "Notifications",
    title: "Notifications",
    sub: "E-mails et alertes de quota",
  },
] as const;

type TabKey = (typeof TABS)[number]["key"];

type Row =
  | {
      kind: "input";
      field: FieldKey;
      label: string;
      hint?: string;
      readOnly?: boolean;
    }
  | { kind: "toggle"; toggle: ToggleKey; label: string; hint?: string }
  | {
      kind: "action";
      label: string;
      hint?: string;
      action: string;
      primary?: boolean;
    }
  | { kind: "signout"; label: string; hint?: string }
  | { kind: "export"; label: string; hint?: string };

type Block = { title: string; note?: string; rows: Row[] };

type FieldKey = "name" | "email" | "lang";
type ToggleKey = "history" | "quota80" | "quota95" | "news";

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
          hint: "Sert d'identifiant de connexion, non modifiable ici",
          readOnly: true,
        },
        {
          kind: "input",
          field: "lang",
          label: "Langue de l'interface",
          // Le champ se saisissait et ne partait nulle part : un réglage qui
          // ne fait rien vaut moins qu'un réglage absent. Il reste affiché,
          // en lecture seule, parce que la question se pose.
          hint: "PinAI n'existe qu'en français pour l'instant",
          readOnly: true,
        },
      ],
    },
    {
      title: "Session",
      rows: [
        {
          kind: "signout",
          label: "Se déconnecter",
          hint: "Ferme la session sur cet appareil",
        },
      ],
    },
  ],
  memory: [],
  billing: [],
  privacy: [
    {
      title: "Données",
      rows: [
        {
          kind: "toggle",
          toggle: "history",
          label: "Conserver l'historique des conversations",
          hint: "Désactivé, vos conversations sont supprimées après 30 jours",
        },
        {
          kind: "export",
          label: "Exporter mes données",
          hint: "Télécharge un fichier JSON avec vos conversations et votre mémoire",
        },
      ],
    },
  ],
  notifs: [
    {
      title: "Alertes de quota",
      rows: [
        {
          kind: "toggle",
          toggle: "quota80",
          label: "Prévenir à 80 % du quota",
          hint: "Un message dans le chat, une fois par semaine",
        },
        {
          kind: "toggle",
          toggle: "quota95",
          label: "Prévenir à 95 % du quota",
          hint: "Un message dans le chat, une fois par semaine",
        },
      ],
    },
    {
      title: "E-mails",
      rows: [
        {
          kind: "toggle",
          toggle: "news",
          label: "Annonces et nouveautés",
          hint: "Les messages liés à votre compte partent de toute façon",
        },
      ],
    },
  ],
};

export type BillingState = {
  planName: string | null;
  priceLabel: string | null;
  statusLabel: string;
  hasCustomer: boolean;
  quotaPercent: number;
  unlimited: boolean;
  renewal: string;
};

type Props = {
  user: { name: string | null; email: string };
  memories: SettingsMemory[];
  memoryEnabled: boolean;
  historyEnabled: boolean;
  quotaWarn80: boolean;
  quotaWarn95: boolean;
  emailNews: boolean;
  isAdmin: boolean;
  emailVerified: boolean;
  billing: BillingState;
  /** Le texte à coller dans l'autre assistant, réglé depuis la console. */
  importInvite: string;
  /** Date de l'import déjà effectué, ou null s'il reste disponible. */
  /** Date du dernier import de mémoire, ou null s'il n'y en a pas eu. */
  dernierImport: string | null;
  /** Là où le compte est ouvert. Une ligne par navigateur reconnu. */
  appareils: AppareilAffiche[];
};

export function ParametresView(props: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("account");
  const [saved, setSaved] = useState(false);
  const [fields, setFields] = useState<Record<FieldKey, string>>({
    name: props.user.name ?? "",
    email: props.user.email,
    lang: "Français",
  });
  const [toggles, setToggles] = useState<Record<ToggleKey, boolean>>({
    history: props.historyEnabled,
    quota80: props.quotaWarn80,
    quota95: props.quotaWarn95,
    news: props.emailNews,
  });
  const [memoryOn, setMemoryOn] = useState(props.memoryEnabled);
  const [memories, setMemories] = useState(props.memories);
  const [portalBusy, setPortalBusy] = useState(false);
  const [verifySent, setVerifySent] = useState<{
    ok: boolean;
    texte: string;
  } | null>(null);

  /** Ouvre le portail Stripe : factures, moyen de paiement, résiliation. */
  const openPortal = async () => {
    setPortalBusy(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        window.alert(detail?.error ?? "Le portail est indisponible.");
        return;
      }
      window.location.assign(detail.url);
    } finally {
      setPortalBusy(false);
    }
  };

  const resendVerification = async () => {
    const res = await fetch("/api/auth/verify", { method: "PUT" });
    const detail = await res.json().catch(() => null);
    setVerifySent(
      res.ok
        ? detail?.sent
          ? {
              ok: true,
              texte:
                "Lien envoyé. Regardez vos courriers indésirables si besoin.",
            }
          : {
              ok: false,
              texte: "L'envoi d'e-mails n'est pas configuré sur ce serveur.",
            }
        : { ok: false, texte: detail?.error ?? "L'envoi a échoué." },
    );
  };

  const current = TABS.find((t) => t.key === tab) ?? TABS[0];

  /** Le nom affiché, l'historique et les deux seuils d'alerte. */
  const onSave = async () => {
    await Promise.all([
      fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fields.name.trim() || null }),
      }),
      fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historyEnabled: toggles.history,
          quotaWarn80: toggles.quota80,
          quotaWarn95: toggles.quota95,
          emailNews: toggles.news,
        }),
      }),
    ]);
    setSaved(true);
    router.refresh();
    setTimeout(() => setSaved(false), 2000);
  };

  const toggleMemory = async () => {
    const next = !memoryOn;
    setMemoryOn(next);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memoryEnabled: next }),
    });
  };

  const removeMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    await fetch(`/api/memory/${id}`, { method: "DELETE" });
    router.refresh();
  };

  const clearMemories = async () => {
    if (!window.confirm("Effacer tout ce que PinAI retient de vous ?")) return;
    setMemories([]);
    await fetch("/api/memory", { method: "DELETE" });
    router.refresh();
  };

  /** Suppression du compte : confirmée en retapant l'adresse e-mail. */
  const deleteAccount = async () => {
    const typed = window.prompt(
      `Cette action est irréversible : conversations, messages et mémoire seront effacés.\n\nTapez « ${props.user.email} » pour confirmer.`,
    );
    if (!typed) return;

    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmEmail: typed }),
    });

    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      window.alert(detail?.error ?? "La suppression a échoué.");
      return;
    }
    await signOut({ callbackUrl: "/" });
  };

  return (
    <div
      className="param-shell"
      style={{
        display: "flex",
        height: "100vh",
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 15,
        lineHeight: 1.55,
        overflow: "hidden",
      }}
    >
      <aside
        className="param-nav"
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

        <HLink
          href="/teams"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            background: c.card,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 10,
            fontSize: 13.5,
            fontWeight: 600,
            color: c.ink,
          }}
          hover={{ background: c.blush }}
        >
          Gérer mes équipes
        </HLink>

        <HLink
          href="/parametres/applications"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            background: c.card,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 10,
            fontSize: 13.5,
            fontWeight: 600,
            color: c.ink,
          }}
          hover={{ background: c.blush }}
        >
          Applications connectées
        </HLink>

        {props.isAdmin ? (
          <Link
            href="/admin"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              background: c.blush,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 600,
              color: c.ink,
            }}
          >
            <span style={{ fontSize: 13 }}>⚙</span>
            Console d&apos;administration
          </Link>
        ) : null}

        <div
          className="param-liens"
          style={{ display: "flex", flexDirection: "column", gap: 4 }}
        >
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
          className="param-pied"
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
            {(props.user.name?.trim() || props.user.email)
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.25,
              minWidth: 0,
            }}
          >
            <span
              style={{
                fontSize: 13.5,
                fontWeight: 500,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {props.user.name ?? props.user.email}
            </span>
            <span
              style={{
                fontSize: 11.5,
                color: c.faint,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {props.user.email}
            </span>
          </div>
        </div>
      </aside>

      <main
        className="param-contenu"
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
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.25,
            }}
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
            {tab === "memory" ? (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 18,
                    padding: "20px 22px",
                    background: c.blush,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 16,
                    boxShadow: `4px 4px 0 ${c.ink}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                      lineHeight: 1.4,
                    }}
                  >
                    <span style={{ fontSize: 15, fontWeight: 600 }}>
                      Mémoire active
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: c.muted,
                        textWrap: "pretty",
                      }}
                    >
                      Quand elle est activée, PinAI retient ce que vous lui
                      dites de durable et s&apos;en sert pour mieux vous
                      répondre. Les demandes ponctuelles et le contenu d&apos;un
                      échange ne sont pas conservés. Désactivée, il
                      n&apos;ajoute plus rien et n&apos;utilise plus les notes
                      existantes.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleMemory}
                    aria-pressed={memoryOn}
                    aria-label="Mémoire active"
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
                      justifyContent: memoryOn ? "flex-end" : "flex-start",
                      background: memoryOn ? c.accent : c.clay,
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

                {memoryOn ? (
                  <ImportMemoire
                    invite={props.importInvite}
                    dernierImport={props.dernierImport}
                  />
                ) : null}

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
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      padding: "14px 20px",
                      borderBottom: `2px solid ${c.ink}`,
                      background: c.sand,
                    }}
                  >
                    <span style={{ fontFamily: f.serif, fontSize: 19 }}>
                      Notes mémorisées
                    </span>
                    <span
                      style={{
                        fontFamily: f.mono,
                        fontSize: 12,
                        color: c.muted,
                      }}
                    >
                      {memories.length}
                    </span>
                  </div>

                  {memories.length === 0 ? (
                    <p
                      style={{
                        margin: 0,
                        padding: "20px 22px",
                        fontSize: 14,
                        color: c.faint,
                        textWrap: "pretty",
                      }}
                    >
                      Rien en mémoire pour l&apos;instant. PinAI ajoutera une
                      note quand vous lui direz quelque chose qui vaut la peine
                      d&apos;être retenu.
                    </p>
                  ) : null}

                  {memories.map((m) => (
                    <div
                      key={m.id}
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
                        <span style={{ fontSize: 14.5, textWrap: "pretty" }}>
                          {m.content}
                        </span>
                        <span style={{ fontSize: 12.5, color: c.faint }}>
                          {m.meta}
                        </span>
                      </div>
                      <HButton
                        onClick={() => removeMemory(m.id)}
                        style={{
                          flex: "none",
                          padding: "6px 12px",
                          fontSize: 13,
                          background: c.card,
                          border: `1.5px solid ${line(0.4)}`,
                          borderRadius: 9,
                          cursor: "pointer",
                          color: c.muted,
                        }}
                        hover={{ borderColor: c.red, color: c.ink }}
                      >
                        Supprimer
                      </HButton>
                    </div>
                  ))}
                </div>

                {memories.length > 0 ? (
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
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        flex: 1,
                      }}
                    >
                      <span style={{ fontSize: 15, fontWeight: 600 }}>
                        Tout effacer
                      </span>
                      <span
                        style={{
                          fontSize: 13,
                          color: c.muted,
                          textWrap: "pretty",
                        }}
                      >
                        Supprime définitivement toutes les notes. PinAI
                        repartira de zéro à votre sujet.
                      </span>
                    </div>
                    <HButton
                      onClick={clearMemories}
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
                      Effacer
                    </HButton>
                  </div>
                ) : null}
              </>
            ) : null}

            {tab === "account" && !props.emailVerified ? (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    padding: "16px 20px",
                    background: c.amberBg,
                    border: `2px solid ${c.ink}`,
                    borderRadius: 14,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                    }}
                  >
                    <span style={{ fontSize: 14.5, fontWeight: 600 }}>
                      Adresse non confirmée
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: c.muted,
                        textWrap: "pretty",
                      }}
                    >
                      Sans adresse confirmée, vous ne pourrez pas récupérer
                      votre mot de passe en cas d&apos;oubli.
                    </span>
                  </div>
                  <HButton
                    onClick={resendVerification}
                    style={{
                      flex: "none",
                      padding: "8px 14px",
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
                    Renvoyer le lien
                  </HButton>
                </div>

                {/*
                Le résultat de l'envoi tient sa propre banderole : vert quand le
                lien est parti, rouge sinon. L'encart ambre, lui, garde son
                explication, qui reste vraie tant que l'adresse n'est pas
                confirmée.
              */}
                {verifySent ? (
                  <div
                    role="status"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 14px",
                      background: verifySent.ok ? c.greenBg : c.redBg,
                      border: `2px solid ${verifySent.ok ? c.green : c.red}`,
                      borderRadius: 12,
                      fontSize: 13.5,
                      color: c.ink,
                      textWrap: "pretty",
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        flex: "none",
                        width: 18,
                        height: 18,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "50%",
                        background: verifySent.ok ? c.green : c.red,
                        color: c.card,
                        fontSize: 11,
                        fontWeight: 700,
                        lineHeight: 1,
                      }}
                    >
                      {verifySent.ok ? "✓" : "!"}
                    </span>
                    {verifySent.texte}
                  </div>
                ) : null}
              </div>
            ) : null}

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
                        {props.billing.planName ?? "Aucun forfait"}
                        {props.billing.priceLabel
                          ? ` · ${props.billing.priceLabel}`
                          : ""}
                      </span>
                      <span style={{ fontSize: 13.5, color: c.muted }}>
                        {props.billing.statusLabel}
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
                      {props.billing.hasCustomer ? (
                        <HButton
                          onClick={openPortal}
                          style={{
                            padding: "9px 16px",
                            background: c.accent,
                            color: c.card,
                            border: `2px solid ${c.ink}`,
                            borderRadius: 10,
                            fontSize: 14,
                            fontWeight: 600,
                            cursor: portalBusy ? "wait" : "pointer",
                          }}
                          hover={{ background: c.accentHover }}
                        >
                          {portalBusy ? "Redirection…" : "Gérer l'abonnement"}
                        </HButton>
                      ) : null}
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
                      <span>Consommation de la semaine</span>
                      <span style={{ fontFamily: f.mono }}>
                        {props.billing.unlimited
                          ? "sans limite"
                          : `${props.billing.quotaPercent} % utilisés`}
                      </span>
                    </div>
                    {!props.billing.unlimited ? (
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
                            width: `${props.billing.quotaPercent}%`,
                            background:
                              props.billing.quotaPercent >= 90
                                ? c.red
                                : c.accent,
                          }}
                        />
                      </div>
                    ) : null}
                    <span style={{ fontSize: 12.5, color: c.muted }}>
                      Remise à zéro le {props.billing.renewal}.
                    </span>
                  </div>
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: 13.5,
                    color: c.faint,
                    textWrap: "pretty",
                  }}
                >
                  {props.billing.hasCustomer
                    ? "Vos factures, votre moyen de paiement et la résiliation se trouvent dans le portail Stripe."
                    : "Aucun paiement n'a encore été effectué depuis ce compte."}
                </p>
              </>
            ) : null}

            {tab === "account" ? (
              <AppareilsConnectes appareils={props.appareils} />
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
                    className="param-ligne"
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
                        readOnly={r.readOnly}
                        onChange={(e) =>
                          setFields((prev) => ({
                            ...prev,
                            [r.field]: e.target.value,
                          }))
                        }
                        style={{
                          width: 280,
                          padding: "9px 12px",
                          background: r.readOnly ? c.sand : c.paper,
                          border: `1.5px solid ${r.readOnly ? line(0.35) : c.ink}`,
                          borderRadius: 9,
                          fontSize: 14.5,
                          color: r.readOnly ? c.muted : c.ink,
                          outline: "none",
                        }}
                      />
                    ) : null}

                    {r.kind === "export" ? (
                      <HLink
                        href="/api/account/export"
                        style={{
                          flex: "none",
                          padding: "8px 14px",
                          fontSize: 13.5,
                          fontWeight: 600,
                          background: c.card,
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: 9,
                          color: c.ink,
                        }}
                        hover={{ background: c.blush }}
                      >
                        Télécharger
                      </HLink>
                    ) : null}

                    {r.kind === "signout" ? (
                      <HButton
                        onClick={() => void signOut({ callbackUrl: "/" })}
                        style={{
                          flex: "none",
                          padding: "8px 14px",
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
                        Se déconnecter
                      </HButton>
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
                    Conversations, messages et mémoire sont effacés
                    immédiatement. Action irréversible.
                  </span>
                </div>
                <HButton
                  onClick={deleteAccount}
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
