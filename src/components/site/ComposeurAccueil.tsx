"use client";

import { useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BordureEtoilee } from "@/components/ui/effets";
import { HButton } from "@/components/ui/interactive";
import { useTextes } from "@/components/ui/Langue";
import { T_SITE } from "@/lib/textes/site";
import { c, f } from "@/lib/theme";

/**
 * Le champ de saisie du héros.
 *
 * Ce n'est pas une décoration : ce qu'on y tape ouvre l'app avec la demande
 * posée dans le champ du chat (`/chat?q=`), en passant par la création de
 * compte pour un visiteur. Rien n'est envoyé au modèle depuis l'accueil.
 */
export function ComposeurAccueil({
  exemples,
  suggestions,
  note,
  connecte,
}: {
  exemples: string[];
  suggestions: string[];
  note: string;
  connecte: boolean;
}) {
  const router = useRouter();
  const sobre = useReducedMotion();
  const t = useTextes(T_SITE).composeur;
  const [texte, setTexte] = useState("");
  const [indice, setIndice] = useState(exemples[0] ?? "");
  const champ = useRef<HTMLTextAreaElement>(null);

  // Les exemples se tapent puis s'effacent, un caractère toutes les 50 ms.
  // Une seule minuterie, et elle s'arrête dès que le visiteur écrit.
  useEffect(() => {
    if (sobre || texte || exemples.length < 2) return;
    let p = 0;
    let n = 0;
    let sens = 1;
    let pause = 0;
    const t = setInterval(() => {
      if (pause > 0) {
        pause--;
        return;
      }
      const s = exemples[p];
      n += sens;
      if (n >= s.length) {
        sens = -1;
        pause = 32;
      } else if (n <= 0) {
        sens = 1;
        p = (p + 1) % exemples.length;
        pause = 6;
      }
      setIndice(s.slice(0, Math.max(0, n)));
    }, 50);
    return () => clearInterval(t);
  }, [sobre, texte, exemples]);

  const envoie = () => {
    const demande = texte.trim();
    const cible = demande ? `/chat?q=${encodeURIComponent(demande)}` : "/chat";
    router.push(
      connecte ? cible : `/connexion?mode=signup&next=${encodeURIComponent(cible)}`
    );
  };

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 762,
        marginTop: 20,
        display: "flex",
        flexDirection: "column",
        gap: 22,
        alignItems: "center",
      }}
    >
      <BordureEtoilee couleur={c.ink} anneau={c.edge}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            envoie();
          }}
          style={{
            background: c.card,
            borderRadius: 22,
            padding: "18px 18px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 12,
            textAlign: "left",
            boxShadow: c.ombre,
          }}
        >
          <label htmlFor="demande-accueil" className="sr-only">
            {t.etiquette}
          </label>
          <textarea
            id="demande-accueil"
            ref={champ}
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                envoie();
              }
            }}
            placeholder={indice}
            rows={3}
            maxLength={4000}
            style={{
              background: "transparent",
              border: 0,
              outline: "none",
              resize: "none",
              color: c.ink,
              fontFamily: f.sans,
              fontSize: 17,
              lineHeight: 1.5,
              padding: "4px 6px",
            }}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span style={{ paddingLeft: 6, fontSize: 13.5, color: c.faint }}>{note}</span>
            <HButton
              type="submit"
              aria-label={t.envoyer}
              style={{
                flex: "none",
                width: 38,
                height: 38,
                borderRadius: "50%",
                border: "none",
                background: c.signature,
                color: c.card,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                fontWeight: 700,
                cursor: "pointer",
              }}
              hover={{ background: c.accentHover }}
            >
              ↑
            </HButton>
          </div>
        </form>
      </BordureEtoilee>

      {suggestions.length > 0 ? (
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            justifyContent: "center",
            maxWidth: 800,
          }}
        >
          {suggestions.map((s) => (
            <HButton
              key={s}
              onClick={() => {
                setTexte(`${s} : `);
                champ.current?.focus();
              }}
              style={{
                fontSize: 14,
                color: "#C9C7C2",
                background: "transparent",
                border: `1px solid ${c.edge}`,
                borderRadius: 999,
                padding: "9px 16px",
                cursor: "pointer",
              }}
              hover={{ background: "#1F1F1E", color: "#FFFFFF" }}
            >
              {s}
            </HButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}
