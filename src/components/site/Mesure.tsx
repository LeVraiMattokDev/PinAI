"use client";

import Script from "next/script";
import { useCallback, useSyncExternalStore } from "react";
import { HButton } from "@/components/ui/interactive";
import {
  consentementDuDocument,
  cookieConsentement,
  cookieEfface,
  type Consentement,
} from "@/lib/consentement";
import { c, f, line } from "@/lib/theme";

/**
 * Mesure d'audience, et le consentement qui la conditionne.
 *
 * Le script Google n'est rendu que si le choix vaut « accepte ». Ce n'est pas
 * une nuance : charger `gtag.js` puis « attendre » le consentement laisserait
 * Google déposer ses cookies et recevoir l'adresse IP du visiteur avant même
 * qu'il ait lu le bandeau. Tant qu'il n'a pas dit oui, rien de Google n'est
 * chargé — ni script, ni requête.
 *
 * **Pourquoi `useSyncExternalStore` et pas `useState`.** Le choix vit dans un
 * cookie, c'est-à-dire hors de React, et il n'existe pas au rendu serveur.
 * Le lire dans l'initialiseur d'un `useState` paraît marcher et ne marche pas :
 * le serveur, où `document` n'existe pas, rend toujours le bandeau, tandis que
 * le client le rend parfois non. React trouve alors un HTML qui ne correspond
 * pas à ce qu'il attendait, et n'attache pas ses gestionnaires à cet arbre —
 * le bandeau s'affiche malgré un consentement déjà donné, et ses boutons ne
 * répondent plus. Un seul défaut, deux symptômes.
 *
 * `useSyncExternalStore` est fait pour exactement ça : on lui donne une vue
 * serveur (« pas de choix connu », donc pas de bandeau) et une vue client (le
 * cookie). Le serveur et l'hydratation s'accordent, puis React bascule sur la
 * valeur réelle. Aucune divergence, et le bandeau n'apparaît jamais à qui a
 * déjà répondu.
 */

const ID_MESURE = "G-W3Z8RWLZDS";

/** Émis par le pied de page pour redemander le choix. */
const EVENEMENT_REOUVRIR = "pinai:consentement";

const https = () =>
  typeof window !== "undefined" && window.location.protocol === "https:";

function sAbonner(prevenir: () => void) {
  window.addEventListener(EVENEMENT_REOUVRIR, prevenir);
  return () => window.removeEventListener(EVENEMENT_REOUVRIR, prevenir);
}

/**
 * Vue client : le cookie. Rendre une chaîne — et non un objet — importe, car
 * React compare les instantanés d'un rendu à l'autre et boucherait sur un
 * objet recréé à chaque appel.
 */
const vueClient = () => consentementDuDocument(document.cookie);

/**
 * Vue serveur : on ne sait rien, donc on ne montre rien. C'est aussi le bon
 * comportement si le JavaScript ne s'exécute jamais — pas de bandeau, et
 * surtout pas de mesure.
 */
const vueServeur = (): Consentement => null;

export function Mesure() {
  const choix = useSyncExternalStore(sAbonner, vueClient, vueServeur);

  const repondre = useCallback((reponse: Exclude<Consentement, null>) => {
    document.cookie = cookieConsentement(reponse, https());
    window.dispatchEvent(new Event(EVENEMENT_REOUVRIR));
  }, []);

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
      className="pinai-cookies"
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
          consentement libre, et ne vaudrait donc rien. Sur petit écran ils
          prennent toute la largeur — voir `.pinai-cookies` dans globals.css. */}
      <div
        className="pinai-cookies-boutons"
        style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <HButton
          onClick={() => onRepondre("accepte")}
          style={{
            padding: "11px 18px",
            minHeight: 44,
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
            padding: "11px 18px",
            minHeight: 44,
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
 * Rouvre la question pour revenir sur son choix.
 *
 * Posé dans le pied de page, à côté des liens légaux : c'est là qu'on cherche
 * ce réglage, et un consentement qu'on ne peut pas retirer aussi facilement
 * qu'il a été donné n'en est pas un.
 */
export function BoutonCookies({ style }: { style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      onClick={() => {
        document.cookie = cookieEfface(https());
        window.dispatchEvent(new Event(EVENEMENT_REOUVRIR));
      }}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        font: "inherit",
        color: "inherit",
        cursor: "pointer",
        ...style,
      }}
    >
      Cookies
    </button>
  );
}
