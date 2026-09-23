/**
 * Les crédits API, en micro-euros.
 *
 * Le chat se paie à l'abonnement, l'API se paie à l'usage. Ce sont deux
 * bourses distinctes et elles ne communiquent pas : épuiser son quota de chat
 * ne coupe pas l'API, et vider ses crédits ne coupe pas le chat.
 *
 * L'unité est le micro-euro, millionième d'euro, pour la même raison que le
 * budget : un appel coûte un millième de centime, et la virgule flottante n'a
 * rien à faire sur le chemin de l'argent.
 *
 * Attention aux deux monnaies. Les fournisseurs facturent en dollars, les
 * forfaits et les crédits sont en euros. `coutMicros` d'une ligne d'usage est
 * en micro-dollars, `prixMicros` en micro-euros : les soustraire directement
 * donnerait une marge fausse, d'où `marge` plus bas.
 */

/**
 * Taux dollar vers euro appliqué pour lire une marge.
 *
 * Volontairement une constante et non un cours en direct : la marge affichée
 * dans la console sert à décider d'un tarif, pas à tenir une comptabilité, et
 * un tarif ne se change pas à chaque variation de change. À revoir quand
 * l'écart devient gênant.
 */
export const EURO_PAR_DOLLAR = 0.92;

/**
 * Ce qu'un appel est facturé au compte.
 *
 * Les prix sont donnés par million de jetons, comme chez tous les
 * fournisseurs : c'est l'unité que les développeurs savent comparer, et elle
 * évite d'inventer une monnaie maison dont personne ne connaît le taux.
 */
export function prixDeLAppel(
  jetonsEntree: number,
  jetonsSortie: number,
  prixEntreeMicros: number,
  prixSortieMicros: number,
): number {
  // Un compteur absent rend NaN au premier produit, et `NaN > 0` est faux :
  // le débit serait sauté sans bruit et la colonne recevrait NaN. On ramène
  // donc tout ce qui n'est pas un nombre fini à zéro, explicitement.
  const sain = (valeur: number) => (Number.isFinite(valeur) ? Math.max(0, valeur) : 0);
  const entree = (sain(jetonsEntree) * sain(prixEntreeMicros)) / 1_000_000;
  const sortie = (sain(jetonsSortie) * sain(prixSortieMicros)) / 1_000_000;
  return Math.round(entree + sortie);
}

/**
 * Un assistant n'est proposé à l'API que s'il porte ses deux prix.
 *
 * Exiger les deux n'est pas une formalité : un assistant tarifé en entrée et
 * pas en sortie serait facturé à moitié, et la sortie est la partie chère.
 * Un oubli de console deviendrait une perte silencieuse à chaque appel.
 */
export function tarifePourLAPI(persona: {
  prixEntreeMicros: number;
  prixSortieMicros: number;
}): boolean {
  return persona.prixEntreeMicros > 0 && persona.prixSortieMicros > 0;
}

/**
 * Ce qu'il faut rendre ou prendre en plus une fois le coût réel connu.
 *
 * La réservation couvre l'entrée estimée et le plafond de sortie : le réel
 * est presque toujours plus bas, et l'écart revient au compte. Il peut aussi
 * dépasser, parce que l'entrée n'est qu'estimée avant l'appel ; le surplus
 * est alors pris sur ce qui reste, sans jamais passer sous zéro.
 */
export function regularisation(
  reserveMicros: number,
  reelMicros: number,
): { rendu: number; supplement: number } {
  const sain = (valeur: number) => (Number.isFinite(valeur) ? Math.max(0, Math.round(valeur)) : 0);
  const reserve = sain(reserveMicros);
  const reel = sain(reelMicros);
  return { rendu: Math.max(0, reserve - reel), supplement: Math.max(0, reel - reserve) };
}

/**
 * La marge d'un appel, en micro-euros.
 *
 * `coutMicros` vient du fournisseur et donc en micro-dollars ; `prixMicros`
 * est ce qu'on a facturé, en micro-euros. La conversion se fait ici et nulle
 * part ailleurs, pour qu'on ne puisse pas soustraire deux monnaies par
 * distraction.
 */
export function marge(prixMicros: number, coutMicrosDollars: number): number {
  return Math.round(prixMicros - coutMicrosDollars * EURO_PAR_DOLLAR);
}

/**
 * Le tarif à annoncer publiquement, en euros par million de jetons.
 *
 * La console règle des micro-euros parce que la facturation en a besoin ; la
 * page des modèles, elle, affiche « 0,75 € » et non « 750000 ».
 */
export function eurosParMillion(micros: number): number {
  return Math.round(micros / 10_000) / 100;
}

/**
 * Faut-il déclencher une recharge automatique ?
 *
 * Un seuil nul la désactive, et une recharge nulle aussi : les deux doivent
 * être réglés pour que quoi que ce soit se prélève sans qu'on le demande.
 */
export function doitRecharger(
  soldeMicros: number,
  seuilMicros: number,
  rechargeMicros: number,
): boolean {
  if (seuilMicros <= 0 || rechargeMicros <= 0) return false;
  return soldeMicros < seuilMicros;
}

/** Provenances historiques des intégrations facturées aux crédits. */
const SOURCES_CREDITS = new Set(["API", "INTEGRATION"]);

/**
 * Toute clé API se paie aux crédits, y compris celles utilisées dans PinCode.
 * La connexion au compte PinAI par OAuth reste couverte par l'abonnement ;
 * les intégrations OAuth tierces conservent leur facturation aux crédits.
 * La provenance décrit l'application et ne remplace jamais le type d'accès.
 * Sans type d'accès, la règle sert aux usages internes et historiques.
 */
export function payeParCredits(source: string, kind?: "api-key" | "oauth"): boolean {
  return kind === "api-key" || SOURCES_CREDITS.has(source);
}

/**
 * Le montant offert, tel qu'il est saisi dans la console.
 *
 * Le champ est un texte libre : la virgule est ce qu'on tape naturellement en
 * français, et tout ce qui n'est pas un nombre strictement positif vaut zéro —
 * donc pas d'offre du tout. Une saisie ratée ferme l'offre au lieu de
 * distribuer une somme imprévue.
 */
export function montantOffert(brut: string | undefined): number {
  const valeur = Number(String(brut ?? "").replace(",", "."));
  if (!Number.isFinite(valeur) || valeur <= 0) return 0;
  return Math.round(valeur * 1_000_000);
}

/** Montants proposés, en centimes d'euro. */
export const RECHARGES = [500, 1_000, 2_500, 5_000, 10_000] as const;
