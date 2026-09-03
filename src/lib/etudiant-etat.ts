import { droitOuvert } from "@/lib/remise";

/**
 * L'état d'une demande étudiante, tel qu'il se raconte.
 *
 * Ni server-only ni client-only : la page Tarifs le calcule sur le serveur, et
 * l'encadré en tire le message qu'il affiche. Une seule règle des deux côtés,
 * sinon la page finirait par promettre une remise que la caisse refuse.
 *
 * `EXPIREE` n'existe pas en base : c'est une acceptation dont les douze mois
 * sont écoulés. La distinguer d'une acceptation vivante est tout l'intérêt —
 * l'une applique la remise, l'autre rouvre le formulaire.
 */
export type EtatDemande =
  | "aucune"
  | "EN_ATTENTE"
  | "ACCEPTEE"
  | "EXPIREE"
  | "REFUSEE";

export function etatDemande(
  demande: {
    statut: "EN_ATTENTE" | "ACCEPTEE" | "REFUSEE";
    /** Échéance du droit accordé. */
    fin: Date | null;
  } | null,
  maintenant = new Date(),
): EtatDemande {
  if (!demande) return "aucune";
  if (demande.statut !== "ACCEPTEE") return demande.statut;
  return droitOuvert(demande.fin, maintenant) ? "ACCEPTEE" : "EXPIREE";
}
