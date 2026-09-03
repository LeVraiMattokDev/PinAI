/**
 * Description des documents éditables.
 *
 * Chaque page du site correspond à un document JSON dont la forme est décrite
 * ici. La même description sert à deux choses : fournir le contenu par défaut
 * quand la base est vide, et générer le formulaire d'édition de la console.
 * Ajouter un champ éditable, c'est ajouter une ligne ici et la lire dans la
 * page — il n'y a pas de formulaire à écrire.
 */

export type FieldSpec =
  /** Une ligne de texte. */
  | { kind: "text"; key: string; label: string; hint?: string }
  /** Un paragraphe. */
  | { kind: "textarea"; key: string; label: string; rows?: number; hint?: string }
  /** Une liste de chaînes, saisie une par ligne. */
  | { kind: "lines"; key: string; label: string; hint?: string }
  /** Un oui/non. La valeur stockée est un booléen. */
  | { kind: "switch"; key: string; label: string; hint?: string }
  /**
   * Un choix parmi quelques valeurs. La valeur stockée est celle de l'option,
   * pas son libellé : un réglage transmis à un fournisseur ne doit pas
   * dépendre de la façon dont la console l'écrit en français.
   */
  | {
      kind: "choix";
      key: string;
      label: string;
      options: { valeur: string; label: string }[];
      hint?: string;
    }
  /** Une image téléversée depuis la console. La valeur est son URL. */
  | { kind: "image"; key: string; label: string; hint?: string }
  /** Une liste d'objets, ajoutables et supprimables. */
  | {
      kind: "list";
      key: string;
      label: string;
      /** Nom au singulier, pour le bouton d'ajout. */
      itemLabel: string;
      /**
       * Ajoute en tête plutôt qu'en queue. Pour une liste antichronologique —
       * les livraisons, par exemple — la nouvelle entrée est celle du haut :
       * l'ajouter en bas obligerait à la remonter à la main à chaque fois.
       */
      ajoutEnTete?: boolean;
      fields: FieldSpec[];
      hint?: string;
    };

export type DocSpec = {
  key: string;
  title: string;
  description: string;
  fields: FieldSpec[];
  /** Contenu servi tant que rien n'a été enregistré en base. */
  defaults: Record<string, unknown>;
};

/** Valeur vide correspondant à un champ, pour les ajouts dans une liste. */
export function emptyValue(spec: FieldSpec): unknown {
  switch (spec.kind) {
    case "switch":
      return false;
    case "lines":
      return [];
    case "list":
      return [];
    case "choix":
      // La première option fait office de valeur neutre : c'est à la
      // description du document de la mettre en tête.
      return spec.options[0]?.valeur ?? "";
    default:
      return "";
  }
}

export function emptyItem(fields: FieldSpec[]): Record<string, unknown> {
  return Object.fromEntries(fields.map((f) => [f.key, emptyValue(f)]));
}
