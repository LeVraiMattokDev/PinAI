"use client";

import type { SiteStats } from "@/lib/admin/stats";
import { c, f, line } from "@/lib/theme";

/**
 * Onglet « Statistiques » de la console.
 *
 * Trois familles de chiffres — les comptes, ce qu'ils écrivent, ce que PinAI
 * retient — puis trente jours d'activité. Rien ici n'est destiné à
 * l'utilisateur : c'est la console, on peut donner les nombres bruts.
 */

const nombre = (v: number) => v.toLocaleString("fr-CH");

/** Part en pourcentage, arrondie à l'entier, protégée du dénominateur nul. */
const part = (haut: number, bas: number) =>
  bas === 0 ? "—" : `${Math.round((haut / bas) * 100)} %`;

function Carte({
  label,
  valeur,
  note,
}: {
  label: string;
  valeur: string;
  note?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 5,
        padding: "16px 18px",
        background: c.card,
        border: `2px solid ${c.ink}`,
        borderRadius: 14,
      }}
    >
      <span style={{ fontSize: 12.5, color: c.faint }}>{label}</span>
      <span style={{ fontFamily: f.serif, fontSize: 29, lineHeight: 1.05 }}>
        {valeur}
      </span>
      {note ? (
        <span style={{ fontSize: 12.5, color: c.muted, fontFamily: f.mono }}>
          {note}
        </span>
      ) : null}
    </div>
  );
}

function Bloc({
  titre,
  sous,
  children,
}: {
  titre: string;
  sous: string;
  children: React.ReactNode;
}) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
        <h2 style={{ margin: 0, fontFamily: f.serif, fontWeight: 500, fontSize: 21 }}>
          {titre}
        </h2>
        <span style={{ fontSize: 13, color: c.faint }}>{sous}</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4,1fr)",
          gap: 14,
        }}
      >
        {children}
      </div>
    </section>
  );
}

/**
 * Trois séries superposables sur les mêmes trente colonnes. Chacune a sa
 * propre échelle : les messages écrasent les inscriptions d'un facteur cent,
 * les mettre sur une échelle commune reviendrait à n'en montrer qu'une.
 */
function Serie({
  titre,
  couleur,
  points,
  unite,
}: {
  titre: string;
  couleur: string;
  points: { label: string; valeur: number }[];
  unite: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.valeur));
  const total = points.reduce((s, p) => s + p.valeur, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 600 }}>{titre}</span>
        <span style={{ fontSize: 12.5, color: c.faint, fontFamily: f.mono }}>
          {nombre(total)} {unite} · pic {nombre(max)}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 84 }}>
        {points.map((p, i) => (
          <div
            key={i}
            title={`${p.label} — ${nombre(p.valeur)} ${unite}`}
            style={{
              flex: 1,
              height: `${Math.max(p.valeur === 0 ? 0 : 4, (p.valeur / max) * 100)}%`,
              background: couleur,
              border: p.valeur > 0 ? `1.5px solid ${c.ink}` : "none",
              borderBottom: "none",
              borderRadius: "4px 4px 0 0",
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function StatsPanel({ stats }: { stats: SiteStats }) {
  const { comptes, conversations, messages, memoire, assistants, jours } = stats;
  const totalAssistants = assistants.reduce((s, a) => s + a.conversations, 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
      <Bloc titre="Comptes" sous="qui s'inscrit, qui revient">
        <Carte
          label="Comptes"
          valeur={nombre(comptes.total)}
          note={`+${nombre(comptes.nouveaux30)} sur 30 j · +${nombre(comptes.nouveaux7)} sur 7 j`}
        />
        <Carte
          label="Actifs sur 30 jours"
          valeur={nombre(comptes.actifs30)}
          note={`${part(comptes.actifs30, comptes.total)} des comptes · ${nombre(comptes.actifs7)} sur 7 j`}
        />
        <Carte
          label="Revenus un autre jour"
          valeur={nombre(comptes.fideles30)}
          note={`${part(comptes.fideles30, comptes.actifs30)} des actifs`}
        />
        <Carte
          label="Adresses vérifiées"
          valeur={nombre(comptes.verifies)}
          note={`${part(comptes.verifies, comptes.total)} des comptes`}
        />
      </Bloc>

      <Bloc titre="Conversations" sous="ce que les comptes en font">
        <Carte
          label="Conversations"
          valeur={nombre(conversations.total)}
          note={`+${nombre(conversations.nouvelles30)} sur 30 j`}
        />
        <Carte
          label="Messages"
          valeur={nombre(messages.total)}
          note={`+${nombre(messages.nouveaux30)} sur 30 j`}
        />
        <Carte
          label="Messages par conversation"
          valeur={conversations.messagesMoyens.toLocaleString("fr-CH")}
          note={`${nombre(messages.utilisateur)} envoyés · ${nombre(messages.assistant)} reçus`}
        />
        <Carte
          label="Conversations par actif"
          valeur={conversations.parCompteActif.toLocaleString("fr-CH")}
          note="sur les 30 derniers jours"
        />
      </Bloc>

      <Bloc titre="Usage des fonctions" sous="ce qui sert vraiment">
        <Carte
          label="Réflexion approfondie"
          valeur={nombre(messages.reflexion)}
          note={`${part(messages.reflexion, messages.utilisateur)} des messages envoyés`}
        />
        <Carte
          label="Messages avec image"
          valeur={nombre(messages.avecImage)}
          note={`${nombre(messages.images)} images au total`}
        />
        <Carte
          label="Fiches de mémoire"
          valeur={nombre(memoire.fiches)}
          note={`${memoire.parCompte.toLocaleString("fr-CH")} par compte concerné`}
        />
        <Carte
          label="Comptes avec mémoire"
          valeur={nombre(comptes.avecMemoire)}
          note={`${part(comptes.avecMemoire, comptes.total)} des comptes`}
        />
      </Bloc>

      <section
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 22,
          padding: "20px 22px",
          background: c.card,
          border: `2px solid ${c.ink}`,
          borderRadius: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontFamily: f.serif, fontSize: 20 }}>
            Trente jours d&apos;activité
          </span>
          <span style={{ fontSize: 12.5, color: c.faint, fontFamily: f.mono }}>
            {jours[0]?.label} → {jours[jours.length - 1]?.label}
          </span>
        </div>
        <Serie
          titre="Inscriptions"
          couleur={c.accent}
          unite="comptes"
          points={jours.map((j) => ({ label: j.label, valeur: j.inscriptions }))}
        />
        <Serie
          titre="Conversations ouvertes"
          couleur={c.blush}
          unite="conversations"
          points={jours.map((j) => ({ label: j.label, valeur: j.conversations }))}
        />
        <Serie
          titre="Messages échangés"
          couleur={c.clay}
          unite="messages"
          points={jours.map((j) => ({ label: j.label, valeur: j.messages }))}
        />
      </section>

      <section
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 14,
          padding: "20px 22px",
          background: c.card,
          border: `2px solid ${c.ink}`,
          borderRadius: 16,
        }}
      >
        <span style={{ fontFamily: f.serif, fontSize: 20 }}>
          Conversations par assistant
        </span>
        {assistants.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
            Aucune conversation pour l&apos;instant.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
            {assistants.map((a) => (
              <div
                key={a.nom}
                style={{ display: "flex", alignItems: "center", gap: 14 }}
              >
                <span style={{ fontSize: 14, width: 190, flex: "none" }}>
                  {a.nom}
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 16,
                    background: c.sand,
                    border: `1.5px solid ${line(0.25)}`,
                    borderRadius: 99,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${totalAssistants === 0 ? 0 : (a.conversations / totalAssistants) * 100}%`,
                      height: "100%",
                      background: c.accent,
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 13,
                    fontFamily: f.mono,
                    color: c.muted,
                    width: 120,
                    flex: "none",
                    textAlign: "right",
                  }}
                >
                  {nombre(a.conversations)} · {part(a.conversations, totalAssistants)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
