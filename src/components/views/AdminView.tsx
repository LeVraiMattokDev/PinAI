"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Chevron } from "@/components/ui/Menu";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ContentPanel } from "@/components/admin/ContentPanel";
import {
  PersonasPanel,
  type AdminPersona,
} from "@/components/admin/PersonasPanel";
import {
  EtudiantsPanel,
  type AdminDemande,
} from "@/components/admin/EtudiantsPanel";
import { PlansPanel } from "@/components/admin/PlansPanel";
import { EmailsPanel } from "@/components/admin/EmailsPanel";
import { PostsPanel, type AdminPost } from "@/components/admin/PostsPanel";
import { StatsPanel } from "@/components/admin/StatsPanel";
import type { EtatAnnonces } from "@/lib/admin/annonces";
import { StatusPanel } from "@/components/admin/StatusPanel";
import { UsersPanel } from "@/components/admin/UsersPanel";
import { ConversationsPanel } from "@/components/admin/ConversationsPanel";
import { TeamsPanel } from "@/components/admin/TeamsPanel";
import { PinCodePanel } from "@/components/admin/PinCodePanel";
import { PinBotPanel } from "@/components/admin/PinBotPanel";
import { VersionsPanel } from "@/components/admin/VersionsPanel";
import { Bascule } from "@/components/ui/anim";
import type {
  AdminIncident,
  AdminPlan,
  AdminService,
  AdminUser,
} from "@/components/admin/types";
import { HButton } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import type { SiteStats } from "@/lib/admin/stats";
import { c, f, line } from "@/lib/theme";
import { nombre } from "@/lib/format";

/**
 * Console d'administration. La mise en page reprend PinAI Admin.dc.html ;
 * les chiffres et les listes viennent désormais de la base.
 */

type Kpis = {
  userCount: number;
  newUsers: number;
  conversationCount: number;
  memoryCount: number;
  /** Tokens consommés sur 30 jours, tâches internes comprises. */
  tokens30: number;
  tokensChat30: number;
  /** Appels dont le décompte a dû être estimé faute de retour du fournisseur. */
  estimated30: number;
};

type Props = {
  admin: { name: string | null; email: string };
  kpis: Kpis;
  chart: { label: string; chat: number; internal: number }[];
  stats: SiteStats;
  /** Consignes générales, montrées en repère dans l'éditeur d'assistant. */
  promptsGeneraux: { identite: string; memoire: string };
  plans: AdminPlan[];
  withoutPlan: number;
  users: AdminUser[];
  services: AdminService[];
  incidents: AdminIncident[];
  content: Record<string, Record<string, unknown> | undefined>;
  posts: AdminPost[];
  documentationPosts: AdminPost[];
  annonces: EtatAnnonces;
  personas: AdminPersona[];
  /** Les demandes de tarif étudiant, celles qui attendent en tête. */
  demandes: AdminDemande[];
  demandesEnAttente: number;
  /** Le pourcentage en vigueur, pour dire ce qu'on accorde. */
  remiseEtudiante: number;
  currentAdminId: string;
};

/**
 * Les quinze onglets de la console, rangés par métier.
 *
 * À plat, la colonne faisait quinze lignes d'égale importance : on la
 * parcourait entière à chaque fois pour retrouver « Forfaits ». Les groupes ne
 * retirent rien et n'ajoutent aucun clic — ils donnent des points de repère
 * dans une liste qu'on lit vingt fois par jour.
 *
 * L'ordre du tableau est l'ordre d'affichage, et les entrées d'un même groupe
 * doivent donc se suivre : c'est un changement de `groupe` qui déclenche un
 * intertitre.
 */
const NAV = [
  {
    key: "overview",
    groupe: "Pilotage",
    label: "Vue d'ensemble",
    title: "Vue d'ensemble",
    sub: "Activité du service et répartition des forfaits",
  },
  {
    key: "stats",
    groupe: "Pilotage",
    label: "Statistiques",
    title: "Statistiques",
    sub: "Inscriptions, conversations, messages et usage des fonctions",
  },
  {
    key: "status",
    groupe: "Pilotage",
    label: "Statut",
    title: "État des services",
    sub: "Ce que voit la page de statut, incidents compris",
  },
  {
    key: "versions",
    groupe: "Pilotage",
    label: "Versions",
    title: "Versions et migrations",
    sub: "Ce qui tourne en ligne, et sur quoi tourne le parc PinCode",
  },
  {
    key: "users",
    groupe: "Comptes",
    label: "Comptes",
    title: "Comptes",
    sub: "Rôles, forfaits, mots de passe et suspensions",
  },
  {
    key: "teams",
    groupe: "Comptes",
    label: "Équipes",
    title: "Équipes",
    sub: "Créer et administrer les équipes, sièges et connaissances",
  },
  {
    key: "etudiants",
    groupe: "Comptes",
    label: "Étudiants",
    title: "Demandes de tarif étudiant",
    sub: "Accorder ou refuser la remise, et dire pourquoi",
  },
  {
    key: "plans",
    groupe: "Offre",
    label: "Forfaits",
    title: "Forfaits",
    sub: "Ce que voit la page Tarifs",
  },
  {
    key: "personas",
    groupe: "Offre",
    label: "Assistants",
    title: "Assistants",
    sub: "Les noms proposés dans le chat, leur modèle et leurs consignes",
  },
  {
    key: "conversations",
    groupe: "Usage",
    label: "Conversations",
    title: "Conversations",
    sub: "Consulter les échanges utilisateurs depuis la console",
  },
  {
    key: "pinbot",
    groupe: "Usage",
    label: "PinBot",
    title: "PinBot",
    sub: "Ordinateurs allumés, tâches en cours et routines, en direct",
  },
  {
    key: "pincode",
    groupe: "Usage",
    label: "PinCode",
    title: "Activité PinCode",
    sub: "Utilisateurs, modèles, tâches et erreurs collectées automatiquement",
  },
  {
    key: "content",
    groupe: "Publication",
    label: "Réglages et e-mails",
    title: "Réglages et e-mails",
    sub: "Les e-mails, les prompts du modèle, l'offre de crédits et la remise étudiante. Les textes du site se modifient dans le code.",
  },
  {
    key: "posts",
    groupe: "Publication",
    label: "Blog",
    title: "Blog",
    sub: "Rédaction, brouillons et publication",
  },
  {
    key: "documentation",
    groupe: "Publication",
    label: "Documentation",
    title: "Documentation",
    sub: "Catégories, guides, brouillons et publication",
  },
  {
    key: "emails",
    groupe: "Publication",
    label: "Annonces",
    title: "Annonces par e-mail",
    sub: "Écrire à tout le monde, aux abonnés, ou à un forfait précis",
  },
] as const;

/** Les groupes, dans l'ordre où ils apparaissent pour la première fois. */
const GROUPES = [...new Set(NAV.map((n) => n.groupe))];

type NavKey = (typeof NAV)[number]["key"];

const PLAN_COLORS = [c.ink, c.amber, c.faint, c.green, "#5D5B57"];

export function AdminView(props: Props) {
  const [page, setPage] = useState<NavKey>("overview");
  const sobre = useReducedMotion();
  const [groupesOuverts, setGroupesOuverts] = useState<string[]>([
    NAV.find((n) => n.key === "overview")?.groupe ?? GROUPES[0],
  ]);
  const [error, setError] = useState<string | null>(null);

  const current = NAV.find((n) => n.key === page) ?? NAV[0];
  const maxBar = Math.max(1, ...props.chart.map((d) => d.chat + d.internal));
  const perDay = Math.round(props.kpis.tokens30 / 30);
  const internalShare = props.kpis.tokens30
    ? Math.round(
        ((props.kpis.tokens30 - props.kpis.tokensChat30) /
          props.kpis.tokens30) *
          100
      )
    : 0;

  const kpiCards = [
    {
      label: "Comptes",
      value: nombre(props.kpis.userCount),
      delta: `+${props.kpis.newUsers} sur 30 j`,
      color: c.greenText,
    },
    {
      label: "Tokens / jour",
      value: nombre(perDay),
      delta: `${nombre(props.kpis.tokens30)} sur 30 j`,
      color: c.muted,
    },
    {
      label: "Part des tâches internes",
      value: `${internalShare} %`,
      delta:
        props.kpis.estimated30 > 0
          ? `${props.kpis.estimated30} appel(s) estimé(s)`
          : "décompte fourni par le modèle",
      color: props.kpis.estimated30 > 0 ? "#9C6B22" : c.muted,
    },
    {
      label: "Notes en mémoire",
      value: nombre(props.kpis.memoryCount),
      delta: `${nombre(props.kpis.conversationCount)} conversations`,
      color: c.muted,
    },
  ];

  const totalUsersInPlans = props.plans.reduce((n, p) => n + p.userCount, 0);
  const distribution = [
    ...props.plans.map((p, i) => ({
      name: p.name,
      count: p.userCount,
      color: PLAN_COLORS[i % PLAN_COLORS.length],
    })),
    { name: "Sans forfait", count: props.withoutPlan, color: "#4A4945" },
  ].filter((p) => p.count > 0 || props.plans.length <= 5);

  const distributionTotal = Math.max(1, totalUsersInPlans + props.withoutPlan);

  return (
    <div
      className="admin-shell"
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
        className="admin-nav"
        style={{
          width: 236,
          flex: "none",
          display: "flex",
          flexDirection: "column",
          gap: 22,
          padding: "20px 16px",
          background: c.sand,
          borderRight: `1px solid ${c.edge}`,
        }}
      >
        <div
          className="admin-marque"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 4px",
          }}
        >
          <LogoMark size={32} />
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}
          >
            <span style={{ fontFamily: f.titre, fontSize: 19 }}>PinAI</span>
            <span
              style={{
                fontSize: 11,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: c.faint,
              }}
            >
              Admin
            </span>
          </div>
        </div>

        <div
          className="admin-liens"
          style={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          {/* Les groupes se replient : quinze entrées à plat obligeaient à
              parcourir toute la liste. Le groupe de la page ouverte reste
              déplié, et le repère de la page active glisse d'une entrée à
              l'autre au lieu de sauter. */}
          {GROUPES.map((groupe, rang) => {
            const deplie = groupesOuverts.includes(groupe);
            const entrees = NAV.filter((n) => n.groupe === groupe);
            return (
              <div key={groupe} style={{ marginTop: rang === 0 ? 0 : 8 }}>
                <button
                  type="button"
                  aria-expanded={deplie}
                  onClick={() =>
                    setGroupesOuverts((prev) =>
                      prev.includes(groupe)
                        ? prev.filter((g) => g !== groupe)
                        : [...prev, groupe]
                    )
                  }
                  className="menu-entree"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    padding: "6px 12px",
                    border: "none",
                    borderRadius: 8,
                    background: "transparent",
                    cursor: "pointer",
                    fontFamily: f.mono,
                    fontSize: 10.5,
                    letterSpacing: "0.09em",
                    textTransform: "uppercase",
                    color: c.faint,
                  }}
                >
                  {groupe}
                  <Chevron ouvert={deplie} taille={11} />
                </button>
                <AnimatePresence initial={false}>
                  {deplie ? (
                    <motion.div
                      key="liste"
                      initial={sobre ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={sobre ? { opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 0.61, 0.36, 1] }}
                      style={{ overflow: "hidden", display: "flex", flexDirection: "column", gap: 2 }}
                    >
                      {entrees.map((n) => (
                        <button
                          key={n.key}
                          type="button"
                          aria-current={n.key === page ? "page" : undefined}
                          onClick={() => {
                            setPage(n.key);
                            setError(null);
                          }}
                          className={n.key === page ? undefined : "menu-entree"}
                          style={{
                            position: "relative",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            width: "100%",
                            textAlign: "left",
                            padding: "7px 12px",
                            borderRadius: 9,
                            cursor: "pointer",
                            fontSize: 14,
                            fontWeight: n.key === page ? 600 : 400,
                            background: "transparent",
                            border: "none",
                            color: n.key === page ? c.ink : c.muted,
                          }}
                        >
                          {n.key === page ? (
                            <motion.span
                              layoutId={sobre ? undefined : "admin-actif"}
                              aria-hidden
                              transition={{ type: "spring", stiffness: 500, damping: 40 }}
                              style={{
                                position: "absolute",
                                inset: 0,
                                borderRadius: 9,
                                background: c.blush,
                                zIndex: 0,
                              }}
                            />
                          ) : null}
                          <span style={{ position: "relative" }}>{n.label}</span>
                          {n.key === "etudiants" && props.demandesEnAttente > 0 ? (
                            <span
                              style={{
                                position: "relative",
                                fontFamily: f.mono,
                                fontSize: 11,
                                padding: "1px 7px",
                                background: c.amberBg,
                                color: c.amber,
                                borderRadius: 99,
                              }}
                            >
                              {props.demandesEnAttente}
                            </span>
                          ) : null}
                          {n.key === "users" ? (
                            <span
                              style={{
                                position: "relative",
                                fontFamily: f.mono,
                                fontSize: 11,
                                padding: "1px 7px",
                                background: c.card,
                                border: `1px solid ${c.edge}`,
                                borderRadius: 99,
                              }}
                            >
                              {props.kpis.userCount}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <div
          className="admin-pied"
          style={{
            marginTop: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              padding: "12px 13px",
              background: c.card,
              border: `1px solid ${line(0.35)}`,
              borderRadius: 12,
            }}
          >
            <Link href="/chat" style={{ fontSize: 13, color: c.ink }}>
              ← Retour à l&apos;app
            </Link>
            <Link href="/statut" style={{ fontSize: 12, color: c.faint }}>
              Page de statut →
            </Link>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 6px 4px",
              borderTop: `1px solid ${line(0.18)}`,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                flex: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: c.clay,
                border: `1px solid ${c.edge}`,
                borderRadius: "50%",
                fontSize: 11.5,
                fontWeight: 600,
              }}
            >
              {(props.admin.name?.trim() || props.admin.email)
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                lineHeight: 1.25,
                minWidth: 0,
                flex: 1,
              }}
            >
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {props.admin.name ?? props.admin.email}
              </span>
              <button
                type="button"
                onClick={() => void signOut({ callbackUrl: "/" })}
                style={{
                  alignSelf: "flex-start",
                  padding: 0,
                  background: "none",
                  border: "none",
                  fontSize: 11.5,
                  color: c.faint,
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Se déconnecter
              </button>
            </div>
          </div>
        </div>
      </aside>

      <main
        className="admin-contenu"
        style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}
      >
        {/* La console n'affiche aucun titre d'écran — le nom de la section
            active sert d'en-tête. Ce h1 donne malgré tout un point d'entrée à
            la navigation par titres. */}
        <h1 className="sr-only">Console d&apos;administration</h1>
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "15px 28px",
            borderBottom: `1px solid ${c.edge}`,
          }}
        >
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}
          >
            <span style={{ fontFamily: f.titre, fontSize: 21 }}>
              {current.title}
            </span>
            <span style={{ fontSize: 12, color: c.faint }}>{current.sub}</span>
          </div>
        </header>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "24px 28px 40px",
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          {error ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 16px",
                background: c.redBg,
                border: `1.5px solid ${c.red}`,
                borderRadius: 12,
                fontSize: 14,
              }}
            >
              <span style={{ flex: 1 }}>{error}</span>
              <HButton
                onClick={() => setError(null)}
                style={{
                  padding: "3px 10px",
                  fontSize: 12.5,
                  background: "transparent",
                  border: `1.5px solid ${c.red}`,
                  borderRadius: 7,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.card }}
              >
                Fermer
              </HButton>
            </div>
          ) : null}

          {/* Le contenu change au même endroit : une transition très courte
              rattache le nouveau panneau au clic qui l'a demandé, là où une
              substitution sèche donne l'impression d'un rechargement. */}
          <Bascule cle={page}>

          {page === "overview" ? (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4,1fr)",
                  gap: 16,
                }}
              >
                {kpiCards.map((k) => (
                  <div
                    key={k.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 5,
                      padding: "18px 20px",
                      background: c.card,
                      border: `1px solid ${c.edge}`,
                      borderRadius: 14,
                    }}
                  >
                    <span style={{ fontSize: 12.5, color: c.faint }}>
                      {k.label}
                    </span>
                    <span
                      style={{
                        fontFamily: f.titre,
                        fontSize: 33,
                        lineHeight: 1.05,
                      }}
                    >
                      {k.value}
                    </span>
                    <span
                      style={{
                        fontSize: 12.5,
                        color: k.color,
                        fontFamily: f.mono,
                      }}
                    >
                      {k.delta}
                    </span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.6fr 1fr",
                  gap: 16,
                  alignItems: "start",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: "20px 22px",
                    background: c.card,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 16,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      // Sur un téléphone, le titre et sa légende se touchaient
                      // faute de place : la légende passe dessous.
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <span style={{ fontFamily: f.titre, fontSize: 20 }}>
                      Tokens consommés par jour
                    </span>
                    <span
                      style={{
                        fontSize: 12.5,
                        color: c.faint,
                        fontFamily: f.mono,
                      }}
                    >
                      30 derniers jours
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      gap: 5,
                      height: 190,
                    }}
                  >
                    {props.chart.map((d, i) => {
                      const total = Math.round(
                        ((d.chat + d.internal) / maxBar) * 100
                      );
                      const chat = Math.round((d.chat / maxBar) * 100);
                      return (
                        <div
                          key={i}
                          title={`${d.label} — ${nombre(d.chat + d.internal)} tokens`}
                          style={{
                            flex: 1,
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "flex-end",
                            height: "100%",
                            gap: 2,
                          }}
                        >
                          <div
                            style={{
                              height: `${total - chat}%`,
                              background: c.blush,
                              border:
                                total - chat > 0
                                  ? `1px solid ${c.edge}`
                                  : "none",
                              borderBottom: "none",
                              borderRadius: "4px 4px 0 0",
                            }}
                          />
                          <div
                            style={{
                              height: `${chat}%`,
                              background: c.accent,
                              border: chat > 0 ? `1px solid ${c.edge}` : "none",
                              borderRadius: "0 0 4px 4px",
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 18,
                      fontSize: 13,
                      color: c.muted,
                      paddingTop: 4,
                      borderTop: `1px solid ${line(0.2)}`,
                    }}
                  >
                    {[
                      { label: "Conversations", bg: c.accent },
                      { label: "Mémoire et titrage", bg: c.blush },
                    ].map((l) => (
                      <span
                        key={l.label}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 7,
                        }}
                      >
                        <span
                          style={{
                            width: 11,
                            height: 11,
                            background: l.bg,
                            border: `1px solid ${c.edge}`,
                            borderRadius: 3,
                            display: "block",
                          }}
                        />
                        {l.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                    padding: "20px 22px",
                    background: c.sand,
                    border: `1px solid ${c.edge}`,
                    borderRadius: 16,
                  }}
                >
                  <span style={{ fontFamily: f.titre, fontSize: 20 }}>
                    Répartition des forfaits
                  </span>
                  {distribution.map((p) => {
                    const pct = Math.round((p.count / distributionTotal) * 100);
                    return (
                      <div
                        key={p.name}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: 14,
                          }}
                        >
                          <span style={{ fontWeight: 500 }}>{p.name}</span>
                          <span
                            style={{
                              fontFamily: f.mono,
                              fontSize: 13,
                              color: c.muted,
                            }}
                          >
                            {p.count} · {pct} %
                          </span>
                        </div>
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
                              width: `${pct}%`,
                              background: p.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {distribution.length === 0 ? (
                    <span style={{ fontSize: 13.5, color: c.faint }}>
                      Aucun forfait défini.
                    </span>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}

          {page === "stats" ? <StatsPanel stats={props.stats} /> : null}

          {page === "users" ? (
            <UsersPanel
              users={props.users}
              plans={props.plans}
              currentAdminId={props.currentAdminId}
              onError={setError}
            />
          ) : null}

          {page === "conversations" ? <ConversationsPanel onError={setError} /> : null}

          {page === "pincode" ? <PinCodePanel onError={setError} /> : null}
          {page === "pinbot" ? <PinBotPanel onError={setError} /> : null}

          {page === "teams" ? (
            <TeamsPanel plans={props.plans} onError={setError} />
          ) : null}

          {page === "etudiants" ? (
            <EtudiantsPanel
              demandes={props.demandes}
              remise={props.remiseEtudiante}
              onError={setError}
            />
          ) : null}

          {page === "plans" ? (
            <PlansPanel
              plans={props.plans}
              personas={props.personas}
              withoutPlan={props.withoutPlan}
              onError={setError}
            />
          ) : null}

          {page === "status" ? (
            <StatusPanel
              services={props.services}
              incidents={props.incidents}
              onError={setError}
            />
          ) : null}

          {page === "personas" ? (
            <PersonasPanel
              personas={props.personas}
              promptsGeneraux={props.promptsGeneraux}
              plans={props.plans}
              onError={setError}
            />
          ) : null}

          {page === "content" ? (
            <ContentPanel stored={props.content} onError={setError} />
          ) : null}

          {page === "posts" ? (
            <PostsPanel posts={props.posts} onError={setError} />
          ) : null}

          {page === "documentation" ? (
            <PostsPanel
              posts={props.documentationPosts}
              kind="documentation"
              onError={setError}
            />
          ) : null}

          {page === "versions" ? <VersionsPanel onError={setError} /> : null}

          {page === "emails" ? (
            <EmailsPanel
              etat={props.annonces}
              plans={props.plans.map((p) => ({ id: p.id, name: p.name }))}
              onError={setError}
            />
          ) : null}

          </Bascule>
        </div>
      </main>
    </div>
  );
}
