import type { Instrumentation } from "next";
import { journal } from "@/lib/journal";

/**
 * Filet posé sous tout le serveur.
 *
 * Une erreur qui traverse le rendu d'une page ou une route sans être
 * rattrapée finissait dans la sortie de Next, mêlée au reste. Elle passe
 * maintenant par le journal, avec la route qui l'a produite — et déclenche
 * l'alerte si un webhook est configuré.
 */
export const onRequestError: Instrumentation.onRequestError = (
  erreur,
  requete,
  contexte,
) => {
  journal.erreur(`${requete.method} ${contexte.routePath || requete.path}`, erreur);
};
