import "server-only";

import { getDoc } from "@/lib/cms/content";
import { REMISE_MAX, remiseValide } from "@/lib/remise";

/**
 * Le tarif étudiant, tel que la console l'a réglé.
 *
 * Une seule source : le document « Page Tarifs ». La page publique y lit ce
 * qu'elle affiche, et la route de paiement ce qu'elle applique — sans quoi
 * l'encadré pourrait annoncer 30 % pendant que Stripe en facture 20.
 */

type TarifsEtudiant = {
  etudiantActif?: boolean;
  etudiantRemise?: string;
  etudiantTitre?: string;
  etudiantTexte?: string;
  etudiantBouton?: string;
  etudiantNote?: string;
};

export type OffreEtudiante = {
  /** Faux : ni encadré sur la page, ni remise applicable au paiement. */
  actif: boolean;
  /** Pourcentage retiré, entre 1 et 90. */
  remise: number;
  titre: string;
  texte: string;
  bouton: string;
  note: string;
};

export async function offreEtudiante(): Promise<OffreEtudiante> {
  const d = await getDoc<TarifsEtudiant>("tarifs");

  const brut = Number(String(d.etudiantRemise ?? "").replace(",", "."));
  const remise = remiseValide(brut) ? Math.round(brut) : 0;

  return {
    // Une remise de zéro ou hors bornes désactive l'offre : mieux vaut ne
    // rien proposer qu'annoncer une réduction qui ne s'applique pas.
    actif: d.etudiantActif === true && remise > 0,
    remise,
    titre: d.etudiantTitre?.trim() || "Vous étudiez ?",
    texte: d.etudiantTexte?.trim() ?? "",
    bouton: d.etudiantBouton?.trim() || "Tarif étudiant",
    note: d.etudiantNote?.trim() ?? "",
  };
}

export { REMISE_MAX };
