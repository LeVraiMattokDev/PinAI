"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { motion, useReducedMotion } from "motion/react";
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
  /** Le forfait qui s'applique : le meilleur entre le personnel et l'équipe. */
  planName: string | null;
  /** L'équipe qui le fournit, quand il vient d'un siège. */
  viaEquipe: string | null;
  /** L'abonnement personnel encore facturé à côté d'un siège meilleur. */
  personnel: string | null;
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
  /**
   * Le compte a-t-il un mot de passe local ? Les comptes Google n'en ont pas,
   * et la suppression ne peut alors s'appuyer que sur la confirmation par
   * adresse. Quand il y en a un, l'API l'exige (403 `MOT_DE_PASSE_REQUIS`).
   */
  aMotDePasse: boolean;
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
  const sobre = useReducedMotion();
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
  const [saveBusy, setSaveBusy] = useState(false);
  const [motDePasse, setMotDePasse] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /** Ce qui n'a pas pu être enregistré, affiché près du bouton concerné. */
  const [saveError, setSaveError] = useState<string | null>(null);
  const [verifySent, setVerifySent] = useState<{
    ok: boolean;
    texte: string;
  } | null>(null);

  /** Ouvre le portail Stripe : factures, moyen de paiement, résiliation. */
  const openPortal = async () => {
    if (portalBusy) return;
    setPortalBusy(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        // `window.alert` était le seul de l'écran : boîte bloquante, non
        // stylable et hors charte, alors que tout le reste passe par une
        // bannière.
        setSaveError(
          detail?.error ??
            "Le portail de facturation n'a pas pu être ouvert. Réessayez dans un instant.",
        );
        return;
      }
      window.location.assign(detail.url);
    } catch (cause) {
      console.error("parametres: portail de facturation", cause);
      setSaveError(
        "Le portail de facturation n'a pas pu être ouvert. Vérifiez votre connexion et réessayez.",
      );
    } finally {
      setPortalBusy(false);
    }
  };

  const resendVerification = async () => {
    // Sans garde, un clic répété partait en rafale d'e-mails.
    if (verifyBusy) return;
    setVerifyBusy(true);
    try {
      await envoyerVerification();
    } finally {
      setVerifyBusy(false);
    }
  };

  const envoyerVerification = async () => {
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

  /**
   * Le nom affiché, l'historique et les deux seuils d'alerte.
   *
   * On teste `res.ok` avant d'annoncer quoi que ce soit : « Enregistré ✓ »
   * s'affichait auparavant même sur un 500. Sur des bascules de
   * confidentialité comme l'historique, c'est une promesse non tenue.
   */
  const onSave = async () => {
    if (saveBusy) return;
    setSaveBusy(true);
    setSaveError(null);
    try {
      const [profil, reglages] = await Promise.all([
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
      if (!profil.ok || !reglages.ok) {
        setSaveError(
          "Vos réglages n'ont pas pu être enregistrés. Réessayez dans un instant.",
        );
        return;
      }
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setSaveError(
        "Vos réglages n'ont pas pu être enregistrés. Vérifiez votre connexion et réessayez.",
      );
    } finally {
      setSaveBusy(false);
    }
  };

  /** Bascule optimiste : on remet l'interrupteur en place si le serveur refuse. */
  const toggleMemory = async () => {
    const next = !memoryOn;
    const precedent = memoryOn;
    setMemoryOn(next);
    setSaveError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryEnabled: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch (cause) {
      console.error("parametres: bascule mémoire", cause);
      setMemoryOn(precedent);
      setSaveError(
        "La mémoire n'a pas pu être modifiée. Réessayez dans un instant.",
      );
    }
  };

  /**
   * Suppression optimiste : la note disparaissait de l'écran même quand le
   * DELETE échouait, et réapparaissait au rechargement suivant. On garde la
   * liste précédente pour la restaurer.
   */
  const removeMemory = async (id: string) => {
    const precedent = memories;
    setMemories((prev) => prev.filter((m) => m.id !== id));
    setSaveError(null);
    try {
      const res = await fetch(`/api/memory/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch (cause) {
      console.error("parametres: suppression mémoire", cause);
      setMemories(precedent);
      setSaveError(
        "Cette note n'a pas pu être supprimée. Réessayez dans un instant.",
      );
    }
  };

  const clearMemories = async () => {
    if (!window.confirm("Effacer tout ce que PinAI retient de vous ?")) return;
    const precedent = memories;
    setMemories([]);
    setSaveError(null);
    try {
      const res = await fetch("/api/memory", { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch (cause) {
      console.error("parametres: effacement mémoire", cause);
      setMemories(precedent);
      setSaveError(
        "La mémoire n'a pas pu être effacée. Réessayez dans un instant.",
      );
    }
  };

  /**
   * Suppression du compte : confirmée en retapant l'adresse e-mail, et — quand
   * le compte a un mot de passe local — en le saisissant.
   *
   * L'adresse est affichée à l'écran : la ressaisir ne prouve rien de plus
   * qu'un onglet resté ouvert. C'est le mot de passe qui prouve la possession
   * du compte, et l'API le refuse sans (403 `MOT_DE_PASSE_REQUIS`).
   */
  const deleteAccount = async () => {
    if (deleteBusy) return;
    setDeleteError(null);

    if (props.aMotDePasse && !motDePasse) {
      setDeleteError(
        "Saisissez votre mot de passe actuel pour confirmer la suppression.",
      );
      return;
    }

    const typed = window.prompt(
      `Cette action est irréversible : conversations, messages et mémoire seront effacés.\n\nTapez « ${props.user.email} » pour confirmer.`,
    );
    if (!typed) return;

    setDeleteBusy(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmEmail: typed,
          // Absent pour les comptes sans mot de passe local : l'API ne le
          // réclame que si le compte en a un.
          ...(props.aMotDePasse ? { password: motDePasse } : null),
        }),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        setDeleteError(
          detail?.error ??
            "Votre compte n'a pas pu être supprimé. Réessayez dans un instant.",
        );
        // Un mot de passe refusé ne doit pas rester en clair dans le champ.
        if (detail?.code === "MOT_DE_PASSE_REQUIS") setMotDePasse("");
        return;
      }
      await signOut({ callbackUrl: "/" });
    } catch (cause) {
      console.error("parametres: suppression du compte", cause);
      setDeleteError(
        "Votre compte n'a pas pu être supprimé. Vérifiez votre connexion et réessayez.",
      );
    } finally {
      setDeleteBusy(false);
    }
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
          borderRight: `1px solid ${c.edge}`,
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
          <span style={{ fontFamily: f.titre, fontSize: 20 }}>PinAI</span>
        </Link>
        <Link
          href="/chat"
          // Assez haut pour un doigt : 21 px de texte seul ne l'étaient pas.
          style={{ display: "inline-block", fontSize: 13.5, color: c.faint, padding: "10px 4px", margin: "-10px 0" }}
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
            border: `1px solid ${c.edge}`,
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
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            fontSize: 13.5,
            fontWeight: 600,
            color: c.ink,
          }}
          hover={{ background: c.blush }}
        >
          Applications connectées
        </HLink>

        <HLink
          href="/console"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            background: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 10,
            fontSize: 13.5,
            fontWeight: 600,
            color: c.ink,
          }}
          hover={{ background: c.blush }}
        >
          Console API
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
              border: `1px solid ${c.edge}`,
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
              // L'onglet actif ne se signalait que par la graisse, le fond et
              // la bordure : rien qu'un lecteur d'écran puisse annoncer.
              aria-current={t.key === tab ? "page" : undefined}
              style={{
                position: "relative",
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 9,
                cursor: "pointer",
                fontSize: 14.5,
                fontWeight: t.key === tab ? 600 : 400,
                background: "transparent",
                border: "1px solid transparent",
                color: c.ink,
              }}
            >
              {t.key === tab ? (
                <motion.span
                  layoutId={sobre ? undefined : "param-actif"}
                  aria-hidden
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  style={{ position: "absolute", inset: 0, borderRadius: 9, background: c.blush }}
                />
              ) : null}
              <span style={{ position: "relative" }}>{t.label}</span>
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
            borderTop: `1px solid ${line(0.18)}`,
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
              border: `1px solid ${c.edge}`,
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
        {/* La maquette n'affiche pas de titre d'écran : le nom de la section
            active tient lieu d'en-tête. Ce h1 rend quand même la page
            navigable au raccourci « H » d'un lecteur d'écran. */}
        <h1 className="sr-only">Paramètres</h1>
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "16px 30px",
            borderBottom: `1px solid ${c.edge}`,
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
            <h2
              style={{
                margin: 0,
                fontFamily: f.titre,
                fontSize: 22,
                fontWeight: 500,
              }}
            >
              {current.title}
            </h2>
            <span style={{ fontSize: 12.5, color: c.faint }}>
              {current.sub}
            </span>
          </div>
          <HButton
            onClick={onSave}
            disabled={saveBusy}
            style={{
              padding: "9px 18px",
              background: c.accentDeep,
              color: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 10,
              boxShadow: c.ombre,
              fontSize: 14,
              fontWeight: 600,
              cursor: saveBusy ? "wait" : "pointer",
              opacity: saveBusy ? 0.6 : 1,
            }}
            hover={{ background: c.accentHover }}
          >
            {saveBusy ? "Enregistrement…" : saved ? "Enregistré ✓" : "Enregistrer"}
          </HButton>
        </header>
        {/* Une seule bannière pour tous les échecs d'enregistrement de l'écran :
            réglages, bascule de mémoire et suppressions de notes. */}
        {saveError ? (
          <p
            role="alert"
            style={{
              margin: "0 24px",
              padding: "10px 14px",
              background: c.redBg,
              border: `1.5px solid ${c.red}`,
              borderRadius: 9,
              color: c.ink,
              fontSize: 13.5,
            }}
          >
            {saveError}
          </p>
        ) : null}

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
                    border: `1px solid ${c.edge}`,
                    borderRadius: 16,
                    boxShadow: c.ombre,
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
                      border: `1px solid ${c.edge}`,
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
                    border: `1px solid ${c.edge}`,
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
                      borderBottom: `1px solid ${c.edge}`,
                      background: c.sand,
                    }}
                  >
                    <span style={{ fontFamily: f.titre, fontSize: 19 }}>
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
                        borderBottom: `1px solid ${line(0.14)}`,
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
                          border: `1px solid ${line(0.4)}`,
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
                      hover={{ background: c.redBg, borderColor: c.red }}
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
                    border: `1px solid ${c.edge}`,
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
                    disabled={verifyBusy}
                    style={{
                      flex: "none",
                      padding: "8px 14px",
                      fontSize: 13.5,
                      fontWeight: 600,
                      background: c.card,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 9,
                      cursor: verifyBusy ? "wait" : "pointer",
                      opacity: verifyBusy ? 0.6 : 1,
                      color: c.ink,
                    }}
                    hover={{ background: c.blush }}
                  >
                    {verifyBusy ? "Envoi…" : "Renvoyer le lien"}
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
                    border: `1px solid ${c.edge}`,
                    borderRadius: 16,
                    boxShadow: c.ombre,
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
                          fontFamily: f.titre,
                          fontSize: 30,
                          lineHeight: 1.1,
                        }}
                      >
                        {props.billing.planName ?? "Aucun forfait"}
                        {props.billing.priceLabel
                          ? ` · ${props.billing.priceLabel}`
                          : ""}
                      </span>
                      {props.billing.viaEquipe ? (
                        <span style={{ fontSize: 13.5, color: c.muted }}>
                          Fourni par l&apos;équipe {props.billing.viaEquipe}
                        </span>
                      ) : null}
                      {props.billing.personnel ? (
                        <span style={{ fontSize: 13.5, color: c.muted, maxWidth: "52ch" }}>
                          Votre abonnement personnel ({props.billing.personnel}) reste facturé : il ne
                          s&apos;applique pas tant que l&apos;équipe vous donne mieux. {props.billing.statusLabel}
                        </span>
                      ) : props.billing.viaEquipe ? null : (
                        <span style={{ fontSize: 13.5, color: c.muted }}>
                          {props.billing.statusLabel}
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 9 }}>
                      <HLink
                        href="/tarifs"
                        style={{
                          padding: "9px 16px",
                          background: c.card,
                          border: `1px solid ${c.edge}`,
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
                          disabled={portalBusy}
                          style={{
                            padding: "9px 16px",
                            background: c.accentDeep,
                            color: c.card,
                            border: `1px solid ${c.edge}`,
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
                      borderTop: `1px solid ${line(0.25)}`,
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
                          border: `1px solid ${c.edge}`,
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
                  border: `1px solid ${c.edge}`,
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
                    borderBottom: `1px solid ${c.edge}`,
                    background: c.sand,
                  }}
                >
                  <span style={{ fontFamily: f.titre, fontSize: 20 }}>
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
                      borderBottom: `1px solid ${line(0.14)}`,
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
                          border: `1px solid ${r.readOnly ? line(0.2) : c.edge}`,
                          borderRadius: 9,
                          fontSize: 14.5,
                          color: r.readOnly ? c.muted : c.ink,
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
                          border: `1px solid ${c.edge}`,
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
                          border: `1px solid ${c.edge}`,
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
                          border: `1px solid ${c.edge}`,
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
                          border: `1px solid ${c.edge}`,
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
                  flexDirection: "column",
                  gap: 14,
                  padding: "20px 22px",
                  background: c.card,
                  border: `2px solid ${c.red}`,
                  borderRadius: 16,
                }}
              >
                <div
                  className="param-ligne"
                  style={{ display: "flex", alignItems: "center", gap: 18 }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                    }}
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
                    disabled={deleteBusy}
                    style={{
                      flex: "none",
                      padding: "9px 16px",
                      fontSize: 14,
                      fontWeight: 600,
                      background: c.redBg,
                      border: `2px solid ${c.red}`,
                      borderRadius: 10,
                      cursor: deleteBusy ? "wait" : "pointer",
                      color: c.ink,
                      opacity: deleteBusy ? 0.6 : 1,
                    }}
                    hover={{ background: c.redBg, borderColor: c.red }}
                  >
                    {deleteBusy ? "Suppression…" : "Supprimer"}
                  </HButton>
                </div>

                {/* Ré-authentification : exigée par l'API dès que le compte a
                    un mot de passe local. Un compte Google n'en a pas, et le
                    champ n'aurait alors rien à vérifier. */}
                {props.aMotDePasse ? (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 6 }}
                  >
                    <label
                      htmlFor="suppression-mot-de-passe"
                      style={{ fontSize: 13, fontWeight: 600 }}
                    >
                      Votre mot de passe actuel
                    </label>
                    <input
                      id="suppression-mot-de-passe"
                      type="password"
                      autoComplete="current-password"
                      value={motDePasse}
                      onChange={(e) => setMotDePasse(e.target.value)}
                      style={{
                        maxWidth: 320,
                        padding: "9px 11px",
                        border: `1px solid ${c.edge}`,
                        borderRadius: 8,
                        background: c.paper,
                        font: "inherit",
                        fontSize: 14,
                        color: c.ink,
                      }}
                    />
                  </div>
                ) : null}

                {deleteError ? (
                  <p
                    role="alert"
                    style={{
                      margin: 0,
                      fontSize: 13.5,
                      color: c.red,
                      fontWeight: 500,
                    }}
                  >
                    {deleteError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
