"use client";

import type { SiteStats } from "@/lib/admin/stats";
import { c, f, line } from "@/lib/theme";
import { dollars, nombre } from "@/lib/format";

/**
 * Onglet « Statistiques » de la console.
 *
 * Ce que rapporte le service, qui s'inscrit, ce qu'ils écrivent, ce que PinAI
 * retient — puis trente jours d'activité. Rien ici n'est destiné à
 * l'utilisateur : c'est la console, on peut donner les nombres bruts.
 *
 * Les totaux sont accompagnés de leur variation sur trente jours : un nombre
 * seul ne dit pas si le service monte ou descend.
 */


/** Part en pourcentage, arrondie à l'entier, protégée du dénominateur nul. */
const part = (haut: number, bas: number) =>
  bas === 0 ? "—" : `${Math.round((haut / bas) * 100)} %`;

/**
 * Les montants sont stockés en centimes ; on n'affiche pas les centimes.
 *
 * Locale et devise figées : ce composant est rendu côté client, et un
 * formatage qui dépend de l'ICU du navigateur produit une valeur différente de
 * celle rendue par le serveur.
 */
const euros = (cents: number) => `${nombre(Math.round(cents / 100))} €`;

/** Une variation lue d'un coup d'œil : le signe fait la moitié du travail. */
function Ecart({ v }: { v: { pourcent: number | null; precedent: number } }) {
  if (v.pourcent === null) {
    return (
      <span style={{ color: c.muted }}>
        rien sur les 30 jours précédents
      </span>
    );
  }
  const monte = v.pourcent > 0;
  const plat = v.pourcent === 0;
  return (
    <span style={{ color: plat ? c.muted : monte ? c.greenText : c.red }}>
      {monte ? "▲" : plat ? "=" : "▼"} {Math.abs(v.pourcent)} % vs 30 j
      précédents
    </span>
  );
}

function Carte({
  label,
  valeur,
  note,
}: {
  label: string;
  valeur: string;
  note?: React.ReactNode;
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

/** Un grand nombre se lit mieux abrégé : 1,2 M plutôt que 1 240 000. */
function abrege(v: number) {
  if (Math.abs(v) >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(".", ",") + " M";
  if (Math.abs(v) >= 10_000) return Math.round(v / 1000) + " k";
  return nombre(v);
}

/** Une ligne de tableau avec sa barre de proportion. */
function Ligne({
  intitule,
  detail,
  valeur,
  proportion,
  teinte,
}: {
  intitule: string;
  detail?: string;
  valeur: string;
  proportion: number;
  teinte?: string;
}) {
  return (
    <div
      className="admin-barre"
      style={{ display: "flex", alignItems: "center", gap: 14 }}
    >
      <div style={{ width: 210, flex: "none", minWidth: 0 }}>
        <div
          style={{
            fontSize: 13.5,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {intitule}
        </div>
        {detail ? (
          <div style={{ fontSize: 11.5, color: c.faint }}>{detail}</div>
        ) : null}
      </div>
      <div
        style={{
          flex: 1,
          height: 14,
          minWidth: 40,
          background: c.sand,
          border: `1.5px solid ${line(0.25)}`,
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${Math.max(0, Math.min(100, proportion * 100))}%`,
            height: "100%",
            background: teinte ?? c.accent,
          }}
        />
      </div>
      <span
        style={{
          width: 130,
          flex: "none",
          textAlign: "right",
          fontSize: 12.5,
          fontFamily: f.mono,
          color: c.muted,
        }}
      >
        {valeur}
      </span>
    </div>
  );
}

function Tableau({
  titre,
  sous,
  vide,
  children,
}: {
  titre: string;
  sous?: string;
  vide?: boolean;
  children: React.ReactNode;
}) {
  return (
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
      <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
        <span style={{ fontFamily: f.serif, fontSize: 20 }}>{titre}</span>
        {sous ? (
          <span style={{ fontSize: 12.5, color: c.faint }}>{sous}</span>
        ) : null}
      </div>
      {vide ? (
        <p style={{ margin: 0, fontSize: 14, color: c.muted }}>
          Rien à montrer pour l&apos;instant.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {children}
        </div>
      )}
    </section>
  );
}

export function StatsPanel({ stats }: { stats: SiteStats }) {
  const { comptes, conversations, messages, memoire, assistants, jours } = stats;
  const { tokens, modeles, gros } = stats;
  const { revenus, equipes, entonnoir, tendance } = stats;
  const totalAssistants = assistants.reduce((s, a) => s + a.conversations, 0);

  // Chaque marche de l'entonnoir est un sous-ensemble de la précédente : la
  // largeur se lit donc directement, sans légende.
  const marches = [
    { nom: "Inscrits", valeur: entonnoir.inscrits },
    { nom: "Adresse vérifiée", valeur: entonnoir.verifies },
    { nom: "Ont écrit au moins un message", valeur: entonnoir.ontEcrit },
    { nom: "Revenus un autre jour", valeur: entonnoir.revenus },
    { nom: "Abonnés payants", valeur: entonnoir.payants },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
      <Bloc titre="Revenus" sous="ce que le service rapporte chaque mois">
        <Carte
          label="Revenu mensuel récurrent"
          valeur={euros(revenus.mrrCents)}
          note={`${euros(revenus.mrrIndividuelCents)} individuel · ${euros(revenus.mrrEquipesCents)} équipes`}
        />
        <Carte
          label="Abonnements en cours"
          valeur={nombre(revenus.actifs)}
          note={`+${nombre(revenus.nouveaux30)} sur 30 j · ${part(revenus.actifs, comptes.total)} des comptes`}
        />
        <Carte
          label="Résiliations en attente"
          valeur={nombre(revenus.resiliations)}
          note="effectives à la fin de la période en cours"
        />
        <Carte
          label="Paiements en retard"
          valeur={nombre(revenus.enRetard)}
          note={
            revenus.enRetard === 0
              ? "rien à relancer"
              : "revenu compté mais pas acquis"
          }
        />
      </Bloc>

      {revenus.parForfait.length > 0 ? (
        <Tableau titre="Revenu par forfait" sous="sièges d'équipe compris">
          {revenus.parForfait.map((ligne) => (
            <Ligne
              key={ligne.nom}
              intitule={ligne.nom}
              detail={`${nombre(ligne.abonnes)} abonné(s)`}
              valeur={euros(ligne.mrrCents)}
              proportion={
                revenus.mrrCents === 0 ? 0 : ligne.mrrCents / revenus.mrrCents
              }
            />
          ))}
        </Tableau>
      ) : null}

      <Bloc titre="Équipes" sous="ce que les organisations occupent">
        <Carte
          label="Équipes"
          valeur={nombre(equipes.total)}
          note={`${nombre(equipes.membres)} membre(s) au total`}
        />
        <Carte
          label="Sièges achetés"
          valeur={nombre(equipes.sieges)}
          note={`${nombre(equipes.siegesAttribues)} attribué(s) · ${part(equipes.siegesAttribues, equipes.sieges)} d'occupation`}
        />
        <Carte
          label="Invitations en attente"
          valeur={nombre(equipes.invitationsEnAttente)}
          note="non expirées"
        />
        <Carte
          label="Documents indexés"
          valeur={nombre(equipes.documents)}
          note="connaissances d'équipe"
        />
      </Bloc>

      <Tableau titre="De l'inscription au premier euro" sous="chaque marche est incluse dans la précédente">
        {marches.map((marche, rang) => {
          const precedente = rang === 0 ? null : marches[rang - 1];
          return (
            <Ligne
              key={marche.nom}
              intitule={marche.nom}
              detail={
                precedente
                  ? `${part(marche.valeur, precedente.valeur)} de l'étape précédente`
                  : `${part(marche.valeur, entonnoir.inscrits)} du total`
              }
              valeur={nombre(marche.valeur)}
              proportion={
                entonnoir.inscrits === 0 ? 0 : marche.valeur / entonnoir.inscrits
              }
            />
          );
        })}
      </Tableau>

      <Bloc titre="Comptes" sous="qui s'inscrit, qui revient">
        <Carte
          label="Comptes"
          valeur={nombre(comptes.total)}
          note={
            <>
              +{nombre(comptes.nouveaux30)} sur 30 j · <Ecart v={tendance.inscriptions} />
            </>
          }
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
          note={<Ecart v={tendance.conversations} />}
        />
        <Carte
          label="Messages"
          valeur={nombre(messages.total)}
          note={<Ecart v={tendance.messages} />}
        />
        <Carte
          label="Messages par conversation"
          valeur={nombre(conversations.messagesMoyens)}
          note={`${nombre(messages.utilisateur)} envoyés · ${nombre(messages.assistant)} reçus`}
        />
        <Carte
          label="Conversations par actif"
          valeur={nombre(conversations.parCompteActif)}
          note="sur les 30 derniers jours"
        />
      </Bloc>

      <Bloc titre="Tokens" sous="ce que le service consomme">
        <Carte
          label="Ce mois-ci"
          valeur={abrege(tokens.mois)}
          note={`${nombre(tokens.parCompteActif)} par compte actif`}
        />
        <Carte
          label="Sur 30 jours"
          valeur={abrege(tokens.trente)}
          note={<Ecart v={tendance.tokens} />}
        />
        <Carte
          label="Tâches internes"
          valeur={abrege(tokens.interne)}
          note="mémoire et titrage"
        />
        {/* Le total seul ne dit rien de la facture : un jeton rédigé se paie
            trois à cinq fois le prix d'un jeton lu. C'est cette part-là qu'il
            faut regarder bouger avant de conclure qu'un mois coûte cher. */}
        <Carte
          label="Part rédigée"
          valeur={`${tokens.partSortie} %`}
          note={`${abrege(tokens.entree)} lus · ${abrege(tokens.sortie)} écrits, sur 30 jours`}
        />
        <Carte
          label="Décomptes estimés"
          valeur={abrege(tokens.estimes)}
          note={
            tokens.estimes === 0
              ? "le fournisseur compte tout"
              : `${part(tokens.estimes, tokens.chat + tokens.interne)} du total`
          }
        />
      </Bloc>

      <Tableau
        titre="Par modèle"
        sous="appels et tokens, depuis le début"
        vide={modeles.length === 0}
      >
        {modeles.map((m) => (
          <Ligne
            key={m.nom}
            intitule={m.nom}
            detail={`${nombre(m.appels)} appel${m.appels > 1 ? "s" : ""}${
              m.estimes > 0 ? ` · ${nombre(m.estimes)} estimé${m.estimes > 1 ? "s" : ""}` : ""
            }`}
            valeur={`${abrege(m.tokens)} · ${Math.round(m.part * 100)} %`}
            proportion={m.part}
          />
        ))}
      </Tableau>

      <Tableau
        titre="Les plus gros usages"
        sous="sur le cycle en cours, corrections comprises"
        vide={gros.length === 0}
      >
        {gros.map((g) => (
          <Ligne
            key={g.id}
            intitule={g.nom ?? g.email}
            detail={`${g.email}${g.plan ? ` · ${g.plan}` : " · sans forfait"}${
              g.planSource === "organization"
                ? ` · Team ${g.organizationName ?? "Équipe"}`
                : g.planSource === "personal"
                  ? " · personnel"
                  : ""
            }`}
            valeur={`${dollars(g.coutMicros)} · ${g.quota === 0 ? "illimité" : `${g.percent} %`}`}
            // La barre compare les comptes entre eux, pas au quota : celui de
            // tête donne l'échelle. Rapportée au quota, elle serait à zéro
            // pour tout le monde et ne classerait plus rien.
            proportion={g.coutMicros / Math.max(1, gros[0]?.coutMicros ?? 1)}
            teinte={g.percent >= 90 ? c.red : g.percent >= 70 ? c.amber : c.accent}
          />
        ))}
      </Tableau>

      <Bloc titre="Mémoire et images" sous="ce qui sert vraiment">
        <Carte
          label="Messages avec image"
          valeur={nombre(messages.avecImage)}
          note={`${nombre(messages.images)} images au total`}
        />
        <Carte
          label="Fiches de mémoire"
          valeur={nombre(memoire.fiches)}
          note={`${nombre(memoire.parCompte)} par compte concerné`}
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
                className="admin-barre"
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
                    width: 190,
                    flex: "none",
                    textAlign: "right",
                  }}
                >
                  {nombre(a.conversations)} fils · {nombre(a.messages)} réponses
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
