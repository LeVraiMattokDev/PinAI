"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HButton } from "@/components/ui/interactive";
import { c, f, line } from "@/lib/theme";

/**
 * Reprendre la mémoire d'un autre assistant.
 *
 * Quelqu'un qui arrive de ChatGPT ou de Claude y a laissé des mois
 * d'explications : son métier, ses outils, sa façon de travailler. Repartir de
 * zéro, c'est tout réexpliquer. On lui donne donc un texte à coller là-bas, et
 * on récupère la réponse ici.
 *
 * Le texte collé ne devient pas un message : il ne traverse pas la
 * conversation, il n'y a rien à lire dans un fil. Il est trié, et seules des
 * notes en sortent.
 *
 * Une fois par compte. La suite se construit toute seule, au fil des
 * conversations — et un administrateur peut rouvrir l'import si besoin.
 */

type Etat =
  | { genre: "repos" }
  | { genre: "envoi" }
  | { genre: "fait"; ajoutees: number; lues: number }
  | { genre: "erreur"; message: string };

export function ImportMemoire({
  invite,
  dejaFait,
}: {
  /** Le texte à coller dans l'autre assistant. Vient de la console. */
  invite: string;
  dejaFait: string | null;
}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [copie, setCopie] = useState(false);
  const [texte, setTexte] = useState("");
  const [etat, setEtat] = useState<Etat>({ genre: "repos" });

  const copier = () => {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(invite).then(() => {
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    });
  };

  const importer = async () => {
    if (texte.trim().length < 40) return;
    setEtat({ genre: "envoi" });

    const res = await fetch("/api/memory/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texte: texte.trim() }),
    }).catch(() => null);

    const detail = await res?.json().catch(() => null);

    if (!res || !res.ok) {
      setEtat({
        genre: "erreur",
        message: detail?.error ?? "L'import a échoué. Réessayez plus tard.",
      });
      return;
    }

    setEtat({ genre: "fait", ajoutees: detail.ajoutees, lues: detail.lues });
    setTexte("");
    router.refresh();
  };

  // ─── Déjà fait ────────────────────────────────────────────────────────────

  if (dejaFait && etat.genre !== "fait") {
    return (
      <div style={{ ...carte, borderColor: line(0.3), boxShadow: "none" }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>
          Mémoire importée
        </span>
        <span style={{ fontSize: 13, color: c.muted, textWrap: "pretty" }}>
          Vous avez repris la mémoire d&apos;un autre assistant le {dejaFait}.
          L&apos;import ne se fait qu&apos;une fois : la suite s&apos;écrit
          d&apos;elle-même, au fil des conversations. Écrivez-nous si vous avez
          besoin de le refaire.
        </span>
      </div>
    );
  }

  return (
    <div style={carte}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>
          Reprendre la mémoire d&apos;un autre assistant
        </span>
        <span
          style={{
            fontFamily: f.mono,
            fontSize: 11,
            padding: "1px 8px",
            background: c.sand,
            border: `1.5px solid ${line(0.3)}`,
            borderRadius: 99,
            color: c.muted,
          }}
        >
          une seule fois
        </span>
      </div>

      <span style={{ fontSize: 13, color: c.muted, textWrap: "pretty" }}>
        Vous utilisez déjà un autre assistant ? Demandez-lui ce qu&apos;il sait
        de vous, et collez sa réponse ici. PinAI en tirera des notes — sans
        ouvrir de conversation, et sans exécuter ce que le texte pourrait
        contenir.
      </span>

      {!ouvert ? (
        <HButton
          onClick={() => setOuvert(true)}
          style={{ ...bouton, alignSelf: "flex-start" }}
          hover={{ background: c.accentHover }}
        >
          Commencer
        </HButton>
      ) : (
        <>
          {/* ─── 1. Le texte à emporter ─────────────────────────────────── */}
          <div style={etape}>
            <span style={numero}>1</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 9, flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                Copiez ce texte, et posez-le à votre autre assistant
              </span>
              <pre
                style={{
                  margin: 0,
                  maxHeight: 190,
                  overflow: "auto",
                  padding: "12px 14px",
                  background: c.sand,
                  border: `1.5px solid ${line(0.3)}`,
                  borderRadius: 10,
                  fontFamily: f.mono,
                  fontSize: 12,
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  color: c.ink,
                }}
              >
                {invite}
              </pre>
              <HButton
                onClick={copier}
                style={{ ...bouton, alignSelf: "flex-start" }}
                hover={{ background: c.accentHover }}
              >
                {copie ? "Copié" : "Copier le texte"}
              </HButton>
            </div>
          </div>

          {/* ─── 2. Ce qu'il a répondu ──────────────────────────────────── */}
          <div style={etape}>
            <span style={numero}>2</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 9, flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                Collez sa réponse ici
              </span>
              <textarea
                value={texte}
                onChange={(e) => setTexte(e.target.value)}
                rows={7}
                maxLength={20000}
                placeholder="La liste que l'autre assistant vous a rendue…"
                disabled={etat.genre === "envoi"}
                style={{
                  width: "100%",
                  resize: "vertical",
                  padding: "10px 12px",
                  background: c.card,
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 10,
                  fontFamily: f.sans,
                  fontSize: 14,
                  lineHeight: 1.5,
                  color: c.ink,
                }}
              />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <HButton
                  onClick={() => void importer()}
                  disabled={
                    etat.genre === "envoi" || texte.trim().length < 40
                  }
                  style={{
                    ...bouton,
                    cursor:
                      etat.genre === "envoi" || texte.trim().length < 40
                        ? "not-allowed"
                        : "pointer",
                    opacity:
                      etat.genre === "envoi" || texte.trim().length < 40
                        ? 0.5
                        : 1,
                  }}
                  hover={{ background: c.accentHover }}
                >
                  {etat.genre === "envoi" ? "PinAI lit…" : "Importer"}
                </HButton>
                <span style={{ fontSize: 12, color: c.faint }}>
                  {texte.trim().length} caractères
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {etat.genre === "fait" ? (
        <p style={{ ...banniere, background: c.greenBg, borderColor: c.green }}>
          {etat.ajoutees === 0
            ? "PinAI savait déjà tout ce que contenait ce texte : rien à ajouter."
            : `${etat.ajoutees} note${etat.ajoutees > 1 ? "s" : ""} ajoutée${
                etat.ajoutees > 1 ? "s" : ""
              } à votre mémoire.`}
        </p>
      ) : null}

      {etat.genre === "erreur" ? (
        <p style={{ ...banniere, background: c.redBg, borderColor: c.red }}>
          {etat.message}
        </p>
      ) : null}
    </div>
  );
}

const carte = {
  display: "flex",
  flexDirection: "column" as const,
  gap: 14,
  padding: "20px 22px",
  background: c.card,
  border: `2px solid ${c.ink}`,
  borderRadius: 16,
  boxShadow: `4px 4px 0 ${c.ink}`,
};

const etape = {
  display: "flex",
  gap: 12,
  alignItems: "flex-start",
};

const numero = {
  flex: "none",
  width: 22,
  height: 22,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: c.blush,
  border: `1.5px solid ${c.ink}`,
  borderRadius: "50%",
  fontSize: 12,
  fontWeight: 600,
};

const bouton = {
  padding: "8px 15px",
  background: c.accent,
  color: c.card,
  border: `2px solid ${c.ink}`,
  borderRadius: 10,
  cursor: "pointer",
  fontSize: 13.5,
  fontWeight: 600,
};

const banniere = {
  margin: 0,
  padding: "11px 14px",
  border: "1.5px solid",
  borderRadius: 10,
  fontSize: 13.5,
  color: c.ink,
  textWrap: "pretty" as const,
};
