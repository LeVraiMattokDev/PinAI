/**
 * Balises que le modèle glisse dans sa réponse pour agir sur la conversation.
 *
 *   <memoire>Il s'appelle Mathys.</memoire>
 *   <titre>Palette pour la boutique</titre>
 *
 * Elles ne sortent jamais du serveur : le texte diffusé au navigateur en est
 * débarrassé, et c'est la version nettoyée qui part en base.
 *
 * Le mécanisme remplace deux appels supplémentaires au modèle — un pour
 * extraire la mémoire, un pour titrer. Ils coûtaient un aller-retour chacun à
 * chaque échange et rataient leur cible : la réflexion du modèle mangeait leur
 * budget de jetons, si bien que l'assistant promettait de retenir pendant que
 * rien ne s'enregistrait. Ici, la promesse et l'acte sont le même geste.
 *
 * La forme anglaise est acceptée aussi : un modèle entraîné sur l'anglais
 * écrit `<memory>` par habitude, et perdre une note pour une lettre serait un
 * comble.
 *
 * Et pas seulement l'anglais. Observé en production : l'assistant écrivait
 * consciencieusement `<info>Il travaille chez OpenAI.</info>`. La note était
 * juste, l'intention aussi, et tout partait à la poubelle faute du bon nom ;
 * pire, la balise inconnue n'étant pas retirée, l'utilisateur la voyait dans
 * la réponse. On accepte donc les noms qu'un modèle choisit spontanément.
 *
 * Le risque est connu : quelqu'un qui demande à quoi sert la balise `<info>`
 * en XML verra son exemple disparaître de la réponse. C'est un cas rare et
 * sans gravité, en face d'une mémoire qui ne s'écrivait pas.
 */

const MEMOIRE = [
  "memoire",
  "mémoire",
  "memory",
  "info",
  "note",
  "memo",
  "retenir",
  "souvenir",
  "remember",
] as const;
const OUBLI = ["oublie", "oubli", "forget"] as const;
const TITRE = ["titre", "title"] as const;
const TOUTES = [...MEMOIRE, ...OUBLI, ...TITRE];
// Qwen et d'autres modèles de raisonnement placent leur brouillon entre ces
// balises. Ce n'est ni une réponse ni une instruction Piney : il ne doit
// jamais atteindre l'écran ni être conservé dans une conversation.
const THINK = ["think"] as const;
const CACHEES = [...TOUTES, ...THINK];

/** Une balise complète, quel que soit le nom employé. */
function motifComplet(noms: readonly string[]): RegExp {
  return new RegExp("<(" + noms.join("|") + ")>([^]*?)</\\1>", "gi");
}

/**
 * Position d'une balise ouverte que le modèle n'a pas encore refermée, ou -1.
 *
 * Une expression régulière ne convient pas ici : « <memoire>…</memoire> suite »
 * lui ressemble tout autant, et elle avalerait la suite du texte.
 */
function ouvertureEnCours(texte: string): number {
  const bas = texte.toLowerCase();
  let position = -1;
  for (const nom of CACHEES) {
    const ouverture = bas.lastIndexOf("<" + nom + ">");
    if (ouverture < 0) continue;
    if (bas.indexOf("</" + nom + ">", ouverture) < 0) {
      position = Math.max(position, ouverture);
    }
  }
  return position;
}

export type Balises = {
  /** Le texte tel que l'utilisateur doit le voir. */
  visible: string;
  memoires: string[];
  /** Notes que le modèle demande de retirer, désignées par leur contenu. */
  oublis: string[];
  titre: string | null;
};

function contenus(texte: string, noms: readonly string[]): string[] {
  const sortie: string[] = [];
  for (const m of texte.matchAll(motifComplet(noms))) {
    const valeur = m[2].trim();
    if (valeur) sortie.push(valeur);
  }
  return sortie;
}

/** Retire les balises du texte, y compris une balise restée ouverte. */
export function sansBalises(texte: string): string {
  const enCours = ouvertureEnCours(texte);
  const complet = enCours >= 0 ? texte.slice(0, enCours) : texte;
  return complet
    .replace(motifComplet(MEMOIRE), "")
    .replace(motifComplet(OUBLI), "")
    .replace(motifComplet(TITRE), "")
    .replace(motifComplet(THINK), "")
    // Une balise seule sur sa ligne laisse deux sauts de ligne derrière elle.
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function lireBalises(texte: string): Balises {
  return {
    visible: sansBalises(texte),
    memoires: contenus(texte, MEMOIRE).slice(0, 3),
    oublis: contenus(texte, OUBLI).slice(0, 3),
    titre: contenus(texte, TITRE)[0] ?? null,
  };
}

/**
 * Jusqu'où le texte reçu peut être diffusé sans risquer de laisser voir une
 * balise. Une balise arrive en plusieurs morceaux : diffuser au fil de l'eau
 * afficherait « <memo » un instant à l'écran.
 *
 * On s'arrête donc avant toute balise ouverte, et on garde en réserve les
 * derniers caractères, qui pourraient en amorcer une.
 */
export function longueurSure(texte: string): number {
  const ouverture = ouvertureEnCours(texte);
  if (ouverture >= 0) return ouverture;

  // « </memoire » fait dix caractères : c'est le plus long début possible.
  const reserve = 10;
  const dernierChevron = texte.lastIndexOf("<");
  if (dernierChevron >= 0 && texte.length - dernierChevron <= reserve) {
    return dernierChevron;
  }
  return texte.length;
}
