/**
 * Ce que la console a encore le droit de modifier.
 *
 * Les textes du site vivent désormais dans le code, comme sa mise en page :
 * un texte modifiable sans déploiement finissait par masquer la version du
 * code — c'est arrivé aux documents légaux, restés au 1er septembre en ligne
 * alors que le code en portait une révision du 16. Ne restent éditables que
 * les e-mails, les prompts du modèle, l'offre de crédits, et l'interrupteur de
 * la remise étudiante : des réglages, pas des pages.
 *
 * Module pur : il décide à la fois de ce que la lecture retient de la base,
 * de ce que l'API accepte et de ce que le panneau affiche.
 */
export const EDITION: Readonly<Record<string, readonly string[] | "tout">> = {
  emails: "tout",
  model: "tout",
  console: "tout",
  tarifs: ["etudiantActif", "etudiantRemise"],
};

export function estEditable(cle: string) {
  return cle in EDITION;
}

export function champEditable(cle: string, champ: string) {
  const regle = EDITION[cle];
  return regle === "tout" || (regle !== undefined && regle.includes(champ));
}

/**
 * Ne garde d'un document enregistré que les champs encore éditables. Un champ
 * verrouillé resté en base est ignoré : c'est le code qui fait foi.
 */
export function partieEditable(
  cle: string,
  donnees: Record<string, unknown>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(donnees).filter(([champ]) => champEditable(cle, champ))
  );
}
