/**
 * Le consentement aux cookies de mesure d'audience.
 *
 * Deux règles tiennent tout ce fichier, et elles ne sont pas décoratives.
 *
 * 1. **Rien ne se charge avant un « oui » explicite.** Google Analytics dépose
 *    des cookies et transmet des données à un tiers : en Suisse comme dans
 *    l'Espace économique européen, cela suppose un consentement préalable. Le
 *    bandeau n'est donc pas un avis qu'on affiche pendant que le script tourne
 *    déjà — il conditionne son chargement.
 * 2. **Refuser doit être aussi simple qu'accepter.** Un seul clic des deux
 *    côtés, deux boutons de même poids. Un « refuser » caché derrière trois
 *    écrans de réglages ne recueille pas un consentement libre, et ne vaut
 *    donc rien.
 *
 * L'absence de choix n'est pas un refus définitif : on redemandera. Mais tant
 * qu'il n'y a pas de « oui », on se comporte comme si c'était non.
 */

export type Consentement = "accepte" | "refuse" | null;

/** Nom du cookie. Volontairement lisible : il n'y a rien à cacher dedans. */
export const CLE_CONSENTEMENT = "pinai-mesure";

/**
 * Treize mois, la durée au-delà de laquelle un consentement doit être
 * redemandé — recommandation de la CNIL, reprise comme référence commune.
 */
export const DUREE_JOURS = 13 * 30;

export function lireConsentement(brut: string | undefined | null): Consentement {
  if (brut === "accepte" || brut === "refuse") return brut;
  return null;
}

/**
 * Le cookie à poser.
 *
 * `SameSite=Lax` suffit : personne n'a besoin de lire ce choix depuis un autre
 * site. Pas de `Secure` en développement, où l'on sert en clair — un cookie
 * `Secure` y serait simplement ignoré, et le bandeau reviendrait à chaque
 * chargement sans qu'on comprenne pourquoi.
 */
export function cookieConsentement(valeur: Exclude<Consentement, null>, https: boolean) {
  const parts = [
    `${CLE_CONSENTEMENT}=${valeur}`,
    "Path=/",
    `Max-Age=${DUREE_JOURS * 24 * 60 * 60}`,
    "SameSite=Lax",
  ];
  if (https) parts.push("Secure");
  return parts.join("; ");
}

/** Relit le choix depuis `document.cookie`. */
export function consentementDuDocument(cookies: string): Consentement {
  for (const morceau of cookies.split(";")) {
    const [nom, ...reste] = morceau.trim().split("=");
    if (nom === CLE_CONSENTEMENT) return lireConsentement(reste.join("="));
  }
  return null;
}

/**
 * Efface le choix : on repart de « pas de consentement ».
 *
 * C'est ce que fait le lien « Cookies » du pied de page. Retirer le cookie
 * plutôt que de forcer l'affichage du bandeau à côté a une conséquence utile :
 * si la personne s'en va sans répondre, elle se retrouve sans consentement
 * enregistré, donc sans mesure. Fermer la question sans y répondre ne peut
 * jamais valoir acceptation.
 */
export function cookieEfface(https: boolean) {
  const parts = [`${CLE_CONSENTEMENT}=`, "Path=/", "Max-Age=0", "SameSite=Lax"];
  if (https) parts.push("Secure");
  return parts.join("; ");
}
