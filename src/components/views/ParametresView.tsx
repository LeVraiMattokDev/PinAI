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
import { DoubleAuthentification } from "@/components/parametres/DoubleAuthentification";
import { ImportMemoire } from "@/components/parametres/ImportMemoire";
import { HButton, HLink } from "@/components/ui/interactive";
import { Interrupteur } from "@/components/ui/Interrupteur";
import { useChangerLangue, useLangue, useTextes } from "@/components/ui/Langue";
import { LogoMark } from "@/components/ui/Logo";
import { Segment } from "@/components/ui/Segment";
import { estLangue } from "@/lib/langue-rules";
import { T_PARAMETRES } from "@/lib/textes/parametres";
import { Mascotte } from "@/components/ui/Mascotte";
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

const TABS = ["account", "memory", "billing", "privacy", "notifs"] as const;

type TabKey = (typeof TABS)[number];
type Textes = (typeof T_PARAMETRES)["fr"];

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
  | { kind: "export"; label: string; hint?: string }
  | { kind: "langue"; label: string; hint?: string };

type Block = { title: string; note?: string; rows: Row[] };

type FieldKey = "name" | "email";
type ToggleKey = "history" | "quota80" | "quota95" | "news";

function blocs(t: Textes["blocs"]): Record<TabKey, Block[]> {
  return {
    account: [
      {
        title: t.identite,
        rows: [
          { kind: "input", field: "name", label: t.nom },
          {
            kind: "input",
            field: "email",
            label: t.email,
            hint: t.emailAide,
            readOnly: true,
          },
          // Appliquée tout de suite, sans passer par « Enregistrer » : la page
          // se refait dans la langue choisie, et l'attendre laisserait lire un
          // écran qu'on ne comprend peut-être pas.
          { kind: "langue", label: t.langue, hint: t.langueAide },
        ],
      },
      {
        title: t.session,
        rows: [{ kind: "signout", label: t.deconnexion, hint: t.deconnexionAide }],
      },
    ],
    memory: [],
    billing: [],
    privacy: [
      {
        title: t.donnees,
        rows: [
          { kind: "toggle", toggle: "history", label: t.historique, hint: t.historiqueAide },
          { kind: "export", label: t.export, hint: t.exportAide },
        ],
      },
    ],
    notifs: [
      {
        title: t.alertes,
        rows: [
          { kind: "toggle", toggle: "quota80", label: t.quota80, hint: t.quotaAide },
          { kind: "toggle", toggle: "quota95", label: t.quota95, hint: t.quotaAide },
        ],
      },
      {
        title: t.emails,
        rows: [{ kind: "toggle", toggle: "news", label: t.annonces, hint: t.annoncesAide }],
      },
    ],
  };
}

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
  doubleAuth: { active: boolean; possible: boolean; exigeePourAdmin: boolean };
  /** Onglet ouvert d'emblée, d'après l'adresse (`?onglet=`). */
  ongletInitial?: TabKey;
  /** Retour de Stripe après un paiement réussi. */
  paiementReussi?: boolean;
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
  const t = useTextes(T_PARAMETRES);
  const langue = useLangue();
  const changerLangue = useChangerLangue();
  const BLOCKS = blocs(t.blocs);
  const [tab, setTab] = useState<TabKey>(props.ongletInitial ?? "account");
  const [bravo, setBravo] = useState(Boolean(props.paiementReussi));
  const sobre = useReducedMotion();
  const [saved, setSaved] = useState(false);
  const [fields, setFields] = useState<Record<FieldKey, string>>({
    name: props.user.name ?? "",
    email: props.user.email,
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
        setSaveError(detail?.error ?? t.erreurs.portailReessayer);
        return;
      }
      window.location.assign(detail.url);
    } catch (cause) {
      console.error("parametres: portail de facturation", cause);
      setSaveError(t.erreurs.portailConnexion);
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
          ? { ok: true, texte: t.verification.envoye }
          : { ok: false, texte: t.verification.nonConfigure }
        : { ok: false, texte: detail?.error ?? t.verification.echec },
    );
  };

  const current = t.onglets[tab];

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
        setSaveError(t.erreurs.reglagesReessayer);
        return;
      }
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setSaveError(t.erreurs.reglagesConnexion);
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
      setSaveError(t.erreurs.memoire);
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
      setSaveError(t.erreurs.note);
    }
  };

  const clearMemories = async () => {
    if (!window.confirm(t.confirmerEffacement)) return;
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
      setSaveError(t.erreurs.effacement);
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
      setDeleteError(t.erreurs.motDePasse);
      return;
    }

    const typed = window.prompt(t.confirmerSuppression(props.user.email));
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
        setDeleteError(detail?.error ?? t.erreurs.suppressionReessayer);
        // Un mot de passe refusé ne doit pas rester en clair dans le champ.
        if (detail?.code === "MOT_DE_PASSE_REQUIS") setMotDePasse("");
        return;
      }
      await signOut({ callbackUrl: "/" });
    } catch (cause) {
      console.error("parametres: suppression du compte", cause);
      setDeleteError(t.erreurs.suppressionConnexion);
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
      {/* Le seul moment de fête de l'app : on vient de payer, on le dit, et
          le lapin du logo applaudit. Un clic et il s'en va. */}
      {bravo ? (
        <div
          role="status"
          style={{
            position: "fixed",
            right: 20,
            bottom: 20,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            gap: 14,
            maxWidth: 380,
            padding: "14px 16px 14px 10px",
            background: c.card,
            border: `1px solid ${c.edge}`,
            borderRadius: 16,
            boxShadow: c.ombre,
          }}
        >
          <Mascotte pose="bravo" taille={72} libelle={t.bravo.mascotte} />
          <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
            <strong style={{ fontFamily: f.titre, fontWeight: 500, fontSize: 18 }}>{t.bravo.titre}</strong>
            <span style={{ fontSize: 14, color: c.muted }}>{t.bravo.texte}</span>
          </div>
          <button
            type="button"
            onClick={() => setBravo(false)}
            aria-label={t.bravo.fermer}
            style={{ alignSelf: "flex-start", border: "none", background: "transparent", color: c.faint, fontSize: 18, cursor: "pointer", padding: 4 }}
          >
            ×
          </button>
        </div>
      ) : null}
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
          {t.nav.retour}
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
          {t.nav.equipes}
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
          {t.nav.applications}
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
          {t.nav.console}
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
            {t.nav.admin}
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
            {t.nav.parametres}
          </span>
          {TABS.map((cle) => (
            <button
              key={cle}
              type="button"
              onClick={() => setTab(cle)}
              // L'onglet actif ne se signalait que par la graisse, le fond et
              // la bordure : rien qu'un lecteur d'écran puisse annoncer.
              aria-current={cle === tab ? "page" : undefined}
              style={{
                position: "relative",
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                borderRadius: 9,
                cursor: "pointer",
                fontSize: 14.5,
                fontWeight: cle === tab ? 600 : 400,
                background: "transparent",
                border: "1px solid transparent",
                color: c.ink,
              }}
            >
              {cle === tab ? (
                <motion.span
                  layoutId={sobre ? undefined : "param-actif"}
                  aria-hidden
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  style={{ position: "absolute", inset: 0, borderRadius: 9, background: c.blush }}
                />
              ) : null}
              <span style={{ position: "relative" }}>{t.onglets[cle].label}</span>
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
        <h1 className="sr-only">{t.nav.parametres}</h1>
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
            {saveBusy ? t.enregistrement : saved ? t.enregistre : t.enregistrer}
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
                      {t.memoire.active}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: c.muted,
                        textWrap: "pretty",
                      }}
                    >
                      {t.memoire.explication}
                    </span>
                  </div>
                  <Interrupteur actif={memoryOn} onChange={() => toggleMemory()} libelle={t.memoire.active} />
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
                      {t.memoire.notes}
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
                      {t.memoire.vide}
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
                        {t.memoire.supprimer}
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
                        {t.memoire.toutEffacer}
                      </span>
                      <span
                        style={{
                          fontSize: 13,
                          color: c.muted,
                          textWrap: "pretty",
                        }}
                      >
                        {t.memoire.toutEffacerTexte}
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
                      {t.memoire.effacer}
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
                      {t.verification.titre}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: c.muted,
                        textWrap: "pretty",
                      }}
                    >
                      {t.verification.texte}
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
                    {verifyBusy ? t.verification.envoi : t.verification.renvoyer}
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
                        {t.abonnement.actuel}
                      </span>
                      <span
                        style={{
                          fontFamily: f.titre,
                          fontSize: 30,
                          lineHeight: 1.1,
                        }}
                      >
                        {props.billing.planName ?? t.abonnement.aucun}
                        {props.billing.priceLabel
                          ? ` · ${props.billing.priceLabel}`
                          : ""}
                      </span>
                      {props.billing.viaEquipe ? (
                        <span style={{ fontSize: 13.5, color: c.muted }}>
                          {t.abonnement.viaEquipe(props.billing.viaEquipe)}
                        </span>
                      ) : null}
                      {props.billing.personnel ? (
                        <span style={{ fontSize: 13.5, color: c.muted, maxWidth: "52ch" }}>
                          {t.abonnement.personnel(props.billing.personnel)} {props.billing.statusLabel}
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
                        {t.abonnement.changer}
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
                          {portalBusy ? t.abonnement.redirection : t.abonnement.gerer}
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
                      <span>{t.abonnement.consommation}</span>
                      <span style={{ fontFamily: f.mono }}>
                        {props.billing.unlimited
                          ? t.abonnement.sansLimite
                          : t.abonnement.utilises(props.billing.quotaPercent)}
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
                      {t.abonnement.remise(props.billing.renewal)}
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
                    ? t.abonnement.portail
                    : t.abonnement.aucunPaiement}
                </p>
              </>
            ) : null}

            {tab === "account" ? <DoubleAuthentification {...props.doubleAuth} /> : null}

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
                        {t.telecharger}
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
                        {t.blocs.deconnexion}
                      </HButton>
                    ) : null}

                    {r.kind === "langue" ? (
                      <Segment
                        size="sm"
                        aria-label={r.label}
                        value={langue}
                        items={[
                          { value: "fr", label: "Français" },
                          { value: "en", label: "English" },
                        ]}
                        onChange={(v) => {
                          if (estLangue(v)) changerLangue(v);
                        }}
                      />
                    ) : null}

                    {r.kind === "toggle" ? (
                      <Interrupteur
                        actif={toggles[r.toggle]}
                        libelle={r.label}
                        onChange={(v) => setToggles((prev) => ({ ...prev, [r.toggle]: v }))}
                      />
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
                      {t.suppression.titre}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: c.muted,
                        textWrap: "pretty",
                      }}
                    >
                      {t.suppression.texte}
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
                    {deleteBusy ? t.suppression.enCours : t.suppression.bouton}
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
                      {t.suppression.motDePasse}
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
