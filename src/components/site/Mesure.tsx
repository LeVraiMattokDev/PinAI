"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { HButton } from "@/components/ui/interactive";
import {
  consentementDuDocument,
  cookieConsentement,
  type Consentement,
} from "@/lib/consentement";
import { c, f, line } from "@/lib/theme";

/**
 * Mesure d'audience, et le consentement qui la conditionne.
 *
 * Le script Google n'est rendu que si le choix vaut « accepte ». Ce n'est pas
 * une nuance : charger `gtag.js` puis « attendre » le consentement laisserait
 * Google déposer ses cookies et recevoir l'adresse IP du visiteur avant même
 * qu'il ait lu le bandeau. Ici, tant qu'il n'a pas dit oui, rien de Google
 * n'est chargé — ni script, ni requête.
 *
 * Le bandeau ne s'affiche que faute de choix. Une fois le choix fait, il
 * disparaît, et le lien « Cookies » du pied de page le rouvre — un
 * consentement qu'on ne peut pas retirer aussi facilement qu'il a été donné
 * n'en est pas un.
 *
 * Le choix initial est lu dans `document.cookie` au premier rendu plutôt que
 * dans un effet : un effet afficherait le bandeau le temps d'un battement à
 * quelqu'un qui a déjà répondu.
 */

const ID_MESURE = "G-W3Z8RWLZDS";

/** Émis par le pied de page pour redemander le choix. */
const EVENEMENT_REOUVRIR = "pinai:consentement";

export function Mesure() {
  const [choix, setChoix] = useState<Consentement>(() =>
    // `window` est absent au rendu serveur : on part de « pas de choix », donc
    // sans mesure, ce qui est le bon défaut si le JavaScript ne s'exécute pas.
    typeof document === "undefined" ? null : consentementDuDocument(document.cookie),
  );

  // Le pied de page ne partage pas d'état avec ce composant : un événement
  // sur `window` suffit, et évite de hisser le consentement dans un contexte
  // dont personne d'autre n'a besoin.
  useEffect(() => {
    const rouvrir = () => setChoix(null);
    window.addEventListener(EVENEMENT_REOUVRIR, rouvrir);
    return () => window.removeEventListener(EVENEMENT_REOUVRIR, rouvrir);
  }, []);

  function repondre(reponse: Exclude<Consentement, null>) {
    document.cookie = cookieConsentement(
      reponse,
      window.location.protocol === "https:",
    );
    setChoix(reponse);
  }

  return (
    <>
      {choix === "accepte" ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${ID_MESURE}`}
            strategy="afterInteractive"
          />
          <Script id="pinai-mesure" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              // Anonymisation de l'adresse et refus de la publicité : on
              // mesure l'audience, on ne construit pas de profil publicitaire.
              gtag('config', '${ID_MESURE}', { anonymize_ip: true });
              gtag('consent', 'default', {
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied',
                analytics_storage: 'granted',
              });
            `}
          </Script>
        </>
      ) : null}

      {choix === null ? <Bandeau onRepondre={repondre} /> : null}
    </>
  );
}

function Bandeau({
  onRepondre,
}: {
  onRepondre: (reponse: Exclude<Consentement, null>) => void;
}) {
  return (
    <div
      role="dialog"
      aria-label="Mesure d'audience"
      style={{
        position: "fixed",
        left: 16,
        right: 16,
        bottom: 16,
        zIndex: 60,
        maxWidth: 560,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: "18px 20px",
        background: c.card,
        border: `2px solid ${c.ink}`,
        borderRadius: 16,
        boxShadow: `5px 5px 0 ${line(0.5)}`,
      }}
    >
      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55 }}>
        <strong style={{ fontFamily: f.serif, fontSize: 17, fontWeight: 500 }}>
          Un cookie pour compter les visites ?
        </strong>
        <br />
        Il nous dit quelles pages sont lues, rien de plus — et il passe par
        Google Analytics, donc par un tiers. Vos conversations n&apos;y sont
        jamais transmises. Refuser ne change rien au fonctionnement du site.
      </p>

      {/* Deux boutons de même poids : un refus caché ne recueille pas un
          consentement libre, et ne vaudrait donc rien. */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <HButton
          onClick={() => onRepondre("accepte")}
          style={{
            padding: "9px 18px",
            background: c.accentDeep,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 11,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
          hover={{ background: c.accentHover }}
        >
          Accepter
        </HButton>
        <HButton
          onClick={() => onRepondre("refuse")}
          style={{
            padding: "9px 18px",
            background: "transparent",
            color: c.ink,
            border: `2px solid ${c.ink}`,
            borderRadius: 11,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
          hover={{ background: c.blush }}
        >
          Refuser
        </HButton>
      </div>
    </div>
  );
}

/**
 * Rouvre le bandeau pour revenir sur son choix.
 *
 * Posé dans le pied de page, à côté des liens légaux : c'est là qu'on cherche
 * ce réglage, et un consentement qu'on ne peut pas retirer aussi facilement
 * qu'il a été donné n'en est pas un.
 */
export function BoutonCookies({ style }: { style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(EVENEMENT_REOUVRIR))}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        font: "inherit",
        color: "inherit",
        cursor: "pointer",
        textDecoration: "inherit",
        ...style,
      }}
    >
      Cookies
    </button>
  );
}
