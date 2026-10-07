"use client";

import { useEffect, useState } from "react";
import { GestionCompte } from "@/components/admin/GestionCompte";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";
import { dollars, euros } from "@/lib/format";
import type { AdminPlan, AdminUser } from "@/components/admin/types";

const inputStyle = {
  padding: "8px 12px",
  background: c.card,
  border: `1px solid ${c.edge}`,
  borderRadius: 9,
  fontSize: 14,
  color: c.ink,
} as const;

const selectStyle = {
  ...inputStyle,
  padding: "5px 8px",
  fontSize: 13,
  cursor: "pointer",
} as const;

const actionGroupee = {
  padding: "7px 14px",
  background: "transparent",
  border: `1px solid ${c.edge}`,
  borderRadius: 9,
  fontSize: 13.5,
  cursor: "pointer",
  color: c.ink,
} as const;

/** Une seule instance : en recréer une à chaque rendu relancerait les mémos. */
const VIDE: ReadonlySet<string> = new Set();

/**
 * Les colonnes du tableau des comptes.
 *
 * La consommation avait sa place dans la colonne « Compte », coincée entre le
 * nom et le bord : il ne restait alors rien pour l'adresse, coupée au
 * troisième caractère, ni pour les compteurs, qui disparaissaient tout à fait.
 * Elle a désormais la sienne, et `minmax` empêche les colonnes de fondre sous
 * la largeur de ce qu'elles portent.
 */
const COLONNES =
  "28px minmax(240px, 2.2fr) minmax(130px, 0.9fr) minmax(110px, 0.8fr) minmax(175px, 1.15fr) minmax(110px, 0.8fr) minmax(220px, 1.55fr)";

export function UsersPanel({
  users,
  plans,
  currentAdminId,
  onError,
}: {
  users: AdminUser[];
  plans: AdminPlan[];
  currentAdminId: string;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // La recherche et la pagination passent par l'API : la console reste
  // utilisable avec des milliers de comptes, là où la première page seule ne
  // suffirait plus.
  const [rows, setRows] = useState<AdminUser[]>(users);
  const [total, setTotal] = useState(users.length);
  const [page, setPage] = useState(1);
  const [tri, setTri] = useState<"recent" | "usage">("recent");
  const [pageSize, setPageSize] = useState(50);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  /** Le compte ouvert dans le panneau « Gérer ». */
  const [gere, setGere] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), tri });
        if (query.trim()) params.set("q", query.trim());
        const res = await fetch(`/api/admin/users?${params}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setRows(data.users);
        setTotal(data.total);
        setPageSize(data.pageSize);
      } catch {
        // Requête annulée par une frappe suivante : rien à signaler.
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(handle);
    };
  }, [query, page, tri, reloadKey]);

  const visible = rows;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  /**
   * La sélection ne survit pas à un changement de liste.
   *
   * Garder des identifiants cochés après une recherche ou un changement de
   * page donnerait une barre annonçant « 12 comptes » dont onze sont hors de
   * l'écran : on agirait sur ce qu'on ne voit pas.
   */
  const listeAffichee = `${query}|${page}|${tri}|${reloadKey}`;
  const [coches, setCoches] = useState({
    liste: listeAffichee,
    ids: new Set<string>(),
  });
  // Dérivée plutôt que remise à zéro par un effet : la sélection d'une autre
  // liste est simplement ignorée, sans rendu intermédiaire où elle existerait
  // encore.
  const selection = coches.liste === listeAffichee ? coches.ids : VIDE;
  const setSelection = (
    suivant: Set<string> | ((precedent: ReadonlySet<string>) => Set<string>)
  ) =>
    setCoches({
      liste: listeAffichee,
      ids: typeof suivant === "function" ? suivant(selection) : suivant,
    });

  const toutSelectionne =
    visible.length > 0 && visible.every((u) => selection.has(u.id));

  async function groupe(corps: Record<string, unknown>, libelle: string) {
    const ids = [...selection];
    if (
      !window.confirm(
        `${libelle}\n\n${ids.length} compte(s) concerné(s). Cette action s'applique d'un coup.`
      )
    ) {
      return;
    }
    setBusy("groupe");
    onError(null);
    try {
      const res = await fetch("/api/admin/users/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...corps, ids }),
      });
      const detail = await res.json().catch(() => null);
      if (!res.ok) {
        onError(detail?.error ?? `L'action groupée a échoué (${res.status}).`);
        return;
      }
      setSelection(new Set());
      setReloadKey((k) => k + 1);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function call(id: string, init: RequestInit, path = "") {
    setBusy(id);
    onError(null);
    try {
      const res = await fetch(`/api/admin/users/${id}${path}`, {
        headers: { "Content-Type": "application/json" },
        ...init,
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        onError(detail?.error ?? `L'opération a échoué (${res.status}).`);
        return false;
      }
      setReloadKey((k) => k + 1);
      router.refresh();
      return true;
    } finally {
      setBusy(null);
    }
  }

  const patch = (id: string, data: Record<string, unknown>) =>
    call(id, { method: "PATCH", body: JSON.stringify(data) });

  /**
   * Redonne le droit d'importer une mémoire venue d'ailleurs.
   *
   * L'import ne sert qu'une fois par compte. Il arrive qu'il rate — un texte
   * collé de travers, une réponse tronquée : c'est ici qu'on le rouvre.
   */
  async function setPassword(user: AdminUser) {
    const password = window.prompt(
      `Nouveau mot de passe pour ${user.email}.\n\nHuit caractères minimum. Il n'y a pas d'envoi d'e-mail : transmettez-le vous-même.`
    );
    if (!password) return;
    const done = await call(
      user.id,
      { method: "POST", body: JSON.stringify({ password }) },
      "/password"
    );
    if (done) window.alert(`Mot de passe modifié pour ${user.email}.`);
  }

  /**
   * Corrige l'usage du mois. Rien n'est efface : une ligne d'ajustement vient
   * s'ajouter, et l'historique de consommation reste entier.
   */
  async function ajusterUsage(user: AdminUser) {
    const reponse = window.prompt(
      `Usage du cycle de ${user.email} : ${user.quotaPercent} % (${dollars(user.coutUtiliseMicros)} sur ${dollars(user.budgetCycleMicros)}).

` +
        "Laissez vide pour remettre le compteur à zéro, ou entrez un nombre " +
        "de centimes à rendre (par exemple 50) ou à retrancher (-50).",
      ""
    );
    if (reponse === null) return;

    const brut = reponse.trim().replace(/\s/g, "");
    if (brut === "") {
      await call(user.id, { method: "POST", body: JSON.stringify({ action: "zero" }) }, "/usage");
      return;
    }
    const n = Number(brut);
    if (!Number.isFinite(n) || !Number.isInteger(n)) {
      onError("Entrez un nombre entier de centimes, ou rien pour remettre à zéro.");
      return;
    }
    // Rendre du quota se dit en positif : on envoie donc l'opposé.
    await call(user.id, { method: "POST", body: JSON.stringify({ centimes: -n }) }, "/usage");
  }

  /**
   * Les crédits API sont une troisième bourse, sans rapport avec le quota du
   * forfait ni avec les images : ils se paient d'avance et servent l'API.
   * Offrir dix centimes à quelqu'un ne touche donc pas son abonnement.
   */
  async function ajusterCredits(user: AdminUser) {
    const reponse = window.prompt(
      `Crédits API de ${user.email} : ${euros(user.creditsMicros)}.

` +
        "Entrez un nombre de centimes à offrir (par exemple 50) ou à retirer (-50). " +
        "Un retrait s'arrête au solde disponible.",
      "",
    );
    if (reponse === null) return;

    const n = Number(reponse.trim().replace(",", "."));
    if (!Number.isFinite(n) || !Number.isInteger(n) || n === 0) {
      onError("Entrez un nombre entier de centimes, positif ou négatif.");
      return;
    }
    await call(user.id, { method: "POST", body: JSON.stringify({ centimes: n }) }, "/credits");
  }

  /**
   * Les images se règlent séparément des tokens : un crédit de trois images
   * ne doit ni gonfler ni réduire le quota conversationnel du compte.
   */
  async function ajusterImages(user: AdminUser) {
    const reponse = window.prompt(
      `Images de ${user.email} : ${user.imagesUsed} utilisée(s) sur ${user.imageQuota}.\n\n` +
        "Laissez vide pour remettre le compteur à zéro, ou entrez un nombre " +
        "d'images à rendre (par exemple 2) ou à déduire (-2).",
      ""
    );
    if (reponse === null) return;

    const brut = reponse.trim();
    if (brut === "") {
      await call(
        user.id,
        { method: "POST", body: JSON.stringify({ scope: "images", action: "zero" }) },
        "/usage"
      );
      return;
    }
    const n = Number(brut);
    if (!Number.isFinite(n) || !Number.isInteger(n)) {
      onError("Entrez un nombre entier d'images, ou rien pour remettre à zéro.");
      return;
    }
    await call(
      user.id,
      { method: "POST", body: JSON.stringify({ scope: "images", images: -n }) },
      "/usage"
    );
  }

  async function remove(user: AdminUser) {
    const typed = window.prompt(
      `Supprimer définitivement ${user.email} ?\n\nConversations, messages et mémoire partent avec.\nTapez l'adresse pour confirmer.`
    );
    if (typed?.trim().toLowerCase() !== user.email.toLowerCase()) return;
    await call(user.id, { method: "DELETE" });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {gere ? <GestionCompte userId={gere} onFermer={() => setGere(null)} onModifie={() => setReloadKey((k) => k + 1)} /> : null}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Filtrer par nom ou adresse…"
          aria-label="Filtrer les comptes"
          style={{ ...inputStyle, minWidth: 280 }}
        />
        <span style={{ fontSize: 13, color: c.faint, fontFamily: f.mono }}>
          {loading ? "…" : `${visible.length} affichés sur ${total}`}
        </span>

        {/* Trier par usage remonte les comptes qui coûtent, c'est-à-dire ceux
            sur lesquels une décision se prend. */}
        <div
          style={{
            display: "flex",
            gap: 3,
            padding: 3,
            background: c.sand,
            border: `1px solid ${c.edge}`,
            borderRadius: 99,
          }}
        >
          {(
            [
              ["recent", "Récents"],
              ["usage", "Plus gros usage"],
            ] as const
          ).map(([cle, libelle]) => (
            <button
              key={cle}
              type="button"
              onClick={() => {
                setTri(cle);
                setPage(1);
              }}
              aria-pressed={tri === cle}
              style={{
                padding: "4px 11px",
                borderRadius: 99,
                border: "none",
                cursor: "pointer",
                fontSize: 12.5,
                fontWeight: tri === cle ? 600 : 400,
                background: tri === cle ? c.card : "transparent",
                color: c.ink,
              }}
            >
              {libelle}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        {pages > 1 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <HButton
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                background: c.card,
                border: `1px solid ${c.edge}`,
                borderRadius: 8,
                cursor: page <= 1 ? "not-allowed" : "pointer",
                opacity: page <= 1 ? 0.45 : 1,
                color: c.ink,
              }}
              hover={page > 1 ? { background: c.blush } : undefined}
            >
              Précédent
            </HButton>
            <span
              style={{ fontSize: 13, color: c.faint, fontFamily: f.mono }}
            >
              {page} / {pages}
            </span>
            <HButton
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={page >= pages}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                background: c.card,
                border: `1px solid ${c.edge}`,
                borderRadius: 8,
                cursor: page >= pages ? "not-allowed" : "pointer",
                opacity: page >= pages ? 0.45 : 1,
                color: c.ink,
              }}
              hover={page < pages ? { background: c.blush } : undefined}
            >
              Suivant
            </HButton>
          </div>
        ) : null}
      </div>

      {/* La barre n'apparaît qu'une fois quelque chose de sélectionné : une
          rangée d'actions permanentes sur « rien » ne fait qu'encombrer. */}
      {selection.size > 0 ? (
        <div
          role="region"
          aria-label="Actions groupées"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            padding: "12px 18px",
            background: c.sand,
            border: `1px solid ${c.edge}`,
            borderRadius: 14,
          }}
        >
          <strong style={{ fontSize: 14 }}>
            {selection.size} compte{selection.size > 1 ? "s" : ""} sélectionné
            {selection.size > 1 ? "s" : ""}
          </strong>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
            Forfait
            <select
              defaultValue=""
              disabled={busy !== null}
              onChange={(e) => {
                const valeur = e.target.value;
                e.target.value = "";
                if (!valeur) return;
                const nom =
                  valeur === "aucun"
                    ? "Retirer le forfait"
                    : `Passer au forfait « ${plans.find((p) => p.id === valeur)?.name ?? valeur} »`;
                void groupe(
                  { action: "plan", planId: valeur === "aucun" ? null : valeur },
                  nom
                );
              }}
              aria-label="Changer le forfait des comptes sélectionnés"
              style={selectStyle}
            >
              <option value="">Choisir…</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value="aucun">Aucun forfait</option>
            </select>
          </label>

          <HButton
            onClick={() => void groupe({ action: "verifier" }, "Marquer les adresses comme vérifiées")}
            disabled={busy !== null}
            style={actionGroupee}
            hover={{ background: c.blush }}
          >
            Vérifier l&apos;adresse
          </HButton>
          <HButton
            onClick={() => void groupe({ action: "blocked", blocked: true }, "Suspendre ces comptes")}
            disabled={busy !== null}
            style={actionGroupee}
            hover={{ background: c.blush }}
          >
            Suspendre
          </HButton>
          <HButton
            onClick={() => void groupe({ action: "blocked", blocked: false }, "Réactiver ces comptes")}
            disabled={busy !== null}
            style={actionGroupee}
            hover={{ background: c.blush }}
          >
            Réactiver
          </HButton>

          <div style={{ flex: 1 }} />

          <HButton
            onClick={() => setSelection(new Set())}
            style={{ ...actionGroupee, border: "none", color: c.muted }}
            hover={{ color: c.ink }}
          >
            Tout désélectionner
          </HButton>
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 16,
          // Les colonnes ont une largeur minimale : sur un écran étroit, le
          // tableau défile dans son cadre plutôt que d'écraser son contenu.
          overflowX: "auto",
        }}
      >
        <div
          className="admin-tete-tableau"
          style={{
            display: "grid",
            gridTemplateColumns: COLONNES,
            gap: 12,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.09em",
            textTransform: "uppercase",
            color: c.faint,
            padding: "12px 20px",
            background: c.sand,
            borderBottom: `1px solid ${c.edge}`,
          }}
        >
          <input
            type="checkbox"
            checked={toutSelectionne}
            ref={(el) => {
              // L'état intermédiaire ne s'écrit pas en JSX : il dit « une
              // partie seulement », ce qu'un booléen ne sait pas exprimer.
              if (el) el.indeterminate = selection.size > 0 && !toutSelectionne;
            }}
            onChange={(e) =>
              setSelection(
                e.target.checked ? new Set(visible.map((u) => u.id)) : new Set()
              )
            }
            aria-label="Sélectionner tous les comptes affichés"
            style={{ width: 16, height: 16, accentColor: c.accentDeep }}
          />
          <span>Compte</span>
          <span>Consommation</span>
          <span>Images</span>
          <span>Forfait</span>
          <span>Rôle</span>
          <span>Actions</span>
        </div>

        {visible.length === 0 ? (
          <p style={{ margin: 0, padding: "20px", fontSize: 14, color: c.faint }}>
            Aucun compte ne correspond.
          </p>
        ) : null}

        {visible.map((u) => (
          <div
            key={u.id}
            style={{
              display: "grid",
              gridTemplateColumns: COLONNES,
              alignItems: "center",
              gap: 12,
              padding: "12px 20px",
              borderBottom: `1px solid ${line(0.14)}`,
              opacity: busy === u.id ? 0.5 : 1,
              background: selection.has(u.id)
                ? c.sand
                : u.blocked
                  ? c.redBg
                  : "transparent",
            }}
          >
            <input
              type="checkbox"
              checked={selection.has(u.id)}
              onChange={(e) =>
                setSelection((precedent) => {
                  const suivant = new Set(precedent);
                  if (e.target.checked) suivant.add(u.id);
                  else suivant.delete(u.id);
                  return suivant;
                })
              }
              aria-label={`Sélectionner ${u.email}`}
              style={{ width: 16, height: 16, accentColor: c.accentDeep }}
            />
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 11,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  width: 31,
                  height: 31,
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
                {(u.name?.trim() || u.email).slice(0, 2).toUpperCase()}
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
                    fontWeight: 500,
                    fontSize: 14.5,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {u.name ?? "—"}
                  {u.id === currentAdminId ? (
                    <span style={{ color: c.faint, fontWeight: 400 }}> (vous)</span>
                  ) : null}
                </span>
                {/* L'adresse d'abord, seule sur sa ligne : entassée avec les
                    compteurs, elle se faisait couper au troisième caractère et
                    on ne savait plus de quel compte il s'agissait. */}
                <span
                  title={u.email}
                  style={{
                    fontSize: 13,
                    color: c.muted,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {u.email}
                </span>
                <span style={{ fontSize: 12, color: c.faint }}>
                  {u.conversationCount} conv. · {u.memoryCount} notes · inscrit
                  le {u.createdAt}
                </span>
              </div>
            </div>

            <JaugeQuota
              utilises={u.coutUtiliseMicros}
              quota={u.budgetCycleMicros}
              percent={u.quotaPercent}
            />

            <JaugeImages
              used={u.imagesUsed}
              quota={u.imageQuota}
              remaining={u.imagesRemaining}
            />

            <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
              <div
                title={
                  u.entitlementSource === "organization"
                    ? `Forfait fourni par l'équipe ${u.entitlementOrganizationName ?? ""}`
                    : u.entitlementSource === "personal"
                      ? "Abonnement personnel"
                      : "Forfait gratuit ou quota par défaut"
                }
                style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" }}>
                  {u.planName ?? "Aucun"}
                </span>
                <span
                  style={{
                    minWidth: 0,
                    padding: "2px 6px",
                    border: `1px solid ${line(0.28)}`,
                    borderRadius: 99,
                    background: u.entitlementSource === "organization" ? c.blush : c.sand,
                    color: c.muted,
                    fontSize: 10.5,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {u.entitlementSource === "organization"
                    ? `Team · ${u.entitlementOrganizationName ?? "Équipe"}`
                    : u.entitlementSource === "personal"
                      ? "Personnel"
                      : "Par défaut"}
                </span>
              </div>
              <select
                value={u.planId ?? ""}
                aria-label={`Abonnement personnel de ${u.email}`}
                title="Modifier uniquement l'abonnement personnel"
                onChange={(e) =>
                  patch(u.id, { planId: e.target.value || null })
                }
                style={{ ...selectStyle, width: "100%" }}
              >
                <option value="">Personnel : aucun</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    Personnel : {p.name}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={u.role}
              aria-label={`Rôle de ${u.email}`}
              onChange={(e) => patch(u.id, { role: e.target.value })}
              style={selectStyle}
            >
              <option value="USER">Utilisateur</option>
              <option value="ADMIN">Administrateur</option>
            </select>

            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <HButton
                onClick={() => setGere(u.id)}
                title="Forfait et échéance, heures d'ordinateur, PinBot, sécurité"
                style={{ padding: "5px 10px", fontSize: 12.5, background: c.signature, border: "none", borderRadius: 8, cursor: "pointer", color: c.card, fontWeight: 600 }}
                hover={{ background: c.accentHover }}
              >
                Gérer
              </HButton>
              <HButton
                onClick={() => ajusterUsage(u)}
                title="Remettre le compteur du mois à zéro, ou le corriger"
                style={{
                  padding: "5px 10px",
                  fontSize: 12.5,
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Usage
              </HButton>
              <HButton
                onClick={() => ajusterCredits(u)}
                title={`Crédits API : ${euros(u.creditsMicros)}`}
                style={{
                  padding: "5px 10px",
                  fontSize: 12.5,
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Crédits
              </HButton>
              <HButton
                onClick={() => ajusterImages(u)}
                title="Remettre le compteur d'images à zéro, créditer ou déduire"
                style={{
                  padding: "5px 10px",
                  fontSize: 12.5,
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Images
              </HButton>
              <HButton
                onClick={() => setPassword(u)}
                style={{
                  padding: "5px 10px",
                  fontSize: 12.5,
                  background: c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                Mot de passe
              </HButton>
              <HButton
                onClick={() => patch(u.id, { blocked: !u.blocked })}
                style={{
                  padding: "5px 10px",
                  fontSize: 12.5,
                  background: u.blocked ? c.amberBg : c.card,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                {u.blocked ? "Réactiver" : "Suspendre"}
              </HButton>
              <HButton
                onClick={() => remove(u)}
                style={{
                  padding: "5px 10px",
                  fontSize: 12.5,
                  background: "transparent",
                  border: `1px solid ${line(0.4)}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  color: c.muted,
                }}
                hover={{ borderColor: c.red, color: c.ink, background: c.redBg }}
              >
                Supprimer
              </HButton>
            </div>
          </div>
        ))}
      </div>

      <p style={{ margin: 0, fontSize: 13, color: c.faint, maxWidth: "80ch" }}>
        Suspendre un compte le déconnecte au prochain appel et lui refuse la
        connexion, sans rien effacer. Changer un mot de passe ne déconnecte pas
        les sessions déjà ouvertes : suspendez puis réactivez le compte pour
        cela.
      </p>
    </div>
  );
}

function JaugeImages({
  used,
  quota,
  remaining,
}: {
  used: number;
  quota: number;
  remaining: number;
}) {
  const percent = quota === 0 ? 100 : Math.min(100, Math.round((used / quota) * 100));
  const tone = quota === 0 || remaining === 0 ? c.red : percent >= 70 ? c.amber : c.accent;
  return (
    <div
      style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}
      title={quota === 0 ? "Aucune image incluse" : `${used} sur ${quota} images`}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 6,
          fontSize: 11.5,
          color: c.faint,
          fontFamily: f.mono,
        }}
      >
        <span>{quota === 0 ? "désactivé" : `${used} / ${quota}`}</span>
        <span>{quota === 0 ? "" : `${remaining} restantes`}</span>
      </div>
      <div
        style={{
          height: 7,
          background: c.sand,
          border: `1px solid ${line(0.25)}`,
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div style={{ width: `${percent}%`, height: "100%", background: tone }} />
      </div>
    </div>
  );
}

/**
 * Où en est un compte de son quota du mois.
 *
 * Le chiffre seul ne dit rien : « 128 400 tokens » ne se compare à rien tant
 * qu'on ne connaît pas la limite. La barre donne la réponse d'un coup d'œil,
 * et sa couleur signale ceux qui vont être bloqués avant la fin du mois.
 */
function JaugeQuota({
  utilises,
  quota,
  percent,
}: {
  utilises: number;
  quota: number;
  percent: number;
}) {
  const illimite = quota === 0;
  const teinte = percent >= 90 ? c.red : percent >= 70 ? c.amber : c.accent;
  // Des micro-dollars : l'administrateur veut lire un montant, pas un entier
  // à sept chiffres.

  return (
    <div
      style={{
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
      title={
        illimite
          ? "Quota illimité"
          : `${dollars(utilises)} de modèles sur ${dollars(quota)} ce cycle`
      }
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11.5,
          color: c.faint,
          fontFamily: f.mono,
        }}
      >
        <span>{illimite ? "illimité" : `${percent} %`}</span>
        <span>{dollars(utilises)}</span>
      </div>
      <div
        style={{
          height: 7,
          background: c.sand,
          border: `1px solid ${line(0.25)}`,
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: illimite ? "0%" : `${Math.min(100, percent)}%`,
            height: "100%",
            background: teinte,
          }}
        />
      </div>
    </div>
  );
}
