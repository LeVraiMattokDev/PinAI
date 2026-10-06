/**
 * Ce que PinBot fait seul, ce qu'il ne fait qu'avec votre accord, et ce qu'il
 * ne fait jamais.
 *
 * Décision de Mathys : le bot lit, cherche et crée des fichiers seul ; il
 * s'arrête avant d'envoyer, payer, publier, supprimer ou soumettre. Rakazo
 * exempte au contraire tous les outils de l'ordinateur de validation : cette
 * règle est propre à PinAI.
 *
 * Limite assumée : un clic à des coordonnées d'écran ne dit pas ce qu'il
 * vise. Le bot est instruit de passer par les outils du navigateur, qui
 * nomment les éléments ; ce filet attrape les gestes courants, il ne prouve
 * rien. Un mot de passe, lui, ne passe jamais par le modèle : la saisie est
 * refusée et le bot doit demander la reprise de l'écran.
 */

export type Decision =
  | { decision: "libre" }
  | { decision: "accord"; motif: string }
  | { decision: "interdit"; motif: string };

/** Libellés de boutons et de liens qui engagent l'utilisateur. */
const VERBES_ENGAGEANTS =
  /\b(envoy|send|pay|paie|paye|achet|buy|purchase|command|order|checkout|caisse|publi|publish|post(er)?\b|tweet|supprim|delete|remove|effac|confirm|soum|submit|valid|inscri|sign ?up|subscri|abonn|réserv|reserv|book|transf|virement|don(ner|ate)\b|accept|autoris|authori|install)/i;

/** Commandes du terminal qui sortent des données ou effacent hors du dossier. */
const COMMANDES_ENGAGEANTES: { motif: RegExp; raison: string }[] = [
  {
    motif: /\b(curl|wget|http|httpie)\b[^|;&]*(-X\s*(POST|PUT|PATCH|DELETE)|--data\b|-d\s|--form\b|-F\s|--upload-file|-T\s|--method[= ](POST|PUT|PATCH|DELETE))/i,
    raison: "envoie des données à un site",
  },
  { motif: /\b(sendmail|mailx?|msmtp|ssmtp|mutt|swaks)\b/, raison: "envoie un e-mail" },
  { motif: /\b(ssh|scp|sftp|rsync)\b[^|;&]*@/, raison: "se connecte à une autre machine" },
  { motif: /\bgit\s+push\b/, raison: "publie du code" },
  { motif: /\b(npm|pnpm|yarn)\s+publish\b|\btwine\s+upload\b/, raison: "publie un paquet" },
  {
    motif: /\brm\s+(-[a-zA-Z]*\s+)*(\/(?!home\/pinbot\b)|~\/?\s*$|\*\s*$|\.\s*$)/,
    raison: "supprime des fichiers hors de l'espace de travail",
  },
];

export type ElementDePage = { role?: string; nom?: string; type?: string };

export type ActionNavigateur = {
  kind: string;
  ref?: string;
  text?: string;
  key?: string;
};

function decisionNavigateur(
  actions: ActionNavigateur[],
  elements: Record<string, ElementDePage>
): Decision {
  for (const action of actions) {
    const el = action.ref ? elements[action.ref] : undefined;
    const nom = el?.nom?.trim() ?? "";
    if ((action.kind === "fill" || action.kind === "type") && el?.type === "password") {
      return {
        decision: "interdit",
        motif: "Un mot de passe ne passe jamais par l'assistant : demandez à l'utilisateur de prendre la main.",
      };
    }
    if (action.kind === "submit") {
      return { decision: "accord", motif: `soumettre le formulaire${nom ? ` « ${nom} »` : ""}` };
    }
    if (action.kind === "click" && VERBES_ENGAGEANTS.test(nom)) {
      return { decision: "accord", motif: `cliquer sur « ${nom} »` };
    }
    if (action.kind === "key" && /^(Enter|Return)$/i.test(action.key ?? "") && el?.role === "textbox") {
      return { decision: "accord", motif: `valider le champ${nom ? ` « ${nom} »` : ""} avec Entrée` };
    }
  }
  return { decision: "libre" };
}

/**
 * La décision pour un appel d'outil. `elements` est le dernier relevé de la
 * page (référence → rôle, nom, type), sans lequel un clic ne peut pas être
 * jugé : il reste alors libre, faute de mieux.
 */
export function decider(
  outil: string,
  args: Record<string, unknown>,
  elements: Record<string, ElementDePage> = {}
): Decision {
  if (outil === "navigateur_agir") {
    const actions = Array.isArray(args.actions) ? (args.actions as ActionNavigateur[]) : [];
    return decisionNavigateur(actions, elements);
  }
  if (outil === "terminal") {
    const commande = typeof args.commande === "string" ? args.commande : "";
    for (const { motif, raison } of COMMANDES_ENGAGEANTES) {
      if (motif.test(commande)) return { decision: "accord", motif: `lancer une commande qui ${raison}` };
    }
    return { decision: "libre" };
  }
  return { decision: "libre" };
}
