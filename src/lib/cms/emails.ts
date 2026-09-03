import "server-only";

import { getDoc } from "@/lib/cms/content";
import {
  EMAIL_CONNEXION,
  EMAIL_ETUDIANT_NON,
  EMAIL_ETUDIANT_OUI,
  EMAIL_MOT_DE_PASSE,
  EMAIL_PIED,
  EMAIL_VERIFICATION,
  type ModeleEmail,
} from "@/lib/modeles-email";

/**
 * Les textes des e-mails, tels que la console les a réglés.
 *
 * Ils étaient écrits en dur dans `mail.ts` : changer une phrase demandait un
 * déploiement, et personne d'autre qu'un développeur ne pouvait relire ce que
 * reçoivent les comptes. Ils vivent maintenant dans le document « E-mails »,
 * à côté des textes du site, et se corrigent au même endroit.
 *
 * Un champ vide retombe sur le texte livré : une phrase effacée par mégarde
 * ne produit pas un e-mail à trou.
 */

type EmailsDoc = {
  pied: string;
  verifSujet: string;
  verifTitre: string;
  verifCorps: string[];
  verifBouton: string;
  motdepasseSujet: string;
  motdepasseTitre: string;
  motdepasseCorps: string[];
  motdepasseBouton: string;
  connexionSujet: string;
  connexionTitre: string;
  connexionCorps: string[];
  connexionBouton: string;
  etudiantOuiSujet: string;
  etudiantOuiTitre: string;
  etudiantOuiCorps: string[];
  etudiantOuiBouton: string;
  etudiantNonSujet: string;
  etudiantNonTitre: string;
  etudiantNonCorps: string[];
  etudiantNonBouton: string;
};

/** Le texte saisi, ou celui livré s'il ne reste rien. */
function ou(saisi: string | undefined, defaut: string) {
  return saisi?.trim() || defaut;
}

function lignes(saisies: string[] | undefined, defaut: string[]) {
  const propres = (saisies ?? []).map((l) => l.trim()).filter(Boolean);
  return propres.length > 0 ? propres : defaut;
}

export async function modelesEmail() {
  const d = await getDoc<EmailsDoc>("emails");

  return {
    pied: ou(d.pied, EMAIL_PIED),
    verification: {
      sujet: ou(d.verifSujet, EMAIL_VERIFICATION.sujet),
      titre: ou(d.verifTitre, EMAIL_VERIFICATION.titre),
      corps: lignes(d.verifCorps, EMAIL_VERIFICATION.corps),
      bouton: ou(d.verifBouton, EMAIL_VERIFICATION.bouton),
    } satisfies ModeleEmail,
    motDePasse: {
      sujet: ou(d.motdepasseSujet, EMAIL_MOT_DE_PASSE.sujet),
      titre: ou(d.motdepasseTitre, EMAIL_MOT_DE_PASSE.titre),
      corps: lignes(d.motdepasseCorps, EMAIL_MOT_DE_PASSE.corps),
      bouton: ou(d.motdepasseBouton, EMAIL_MOT_DE_PASSE.bouton),
    } satisfies ModeleEmail,
    connexion: {
      sujet: ou(d.connexionSujet, EMAIL_CONNEXION.sujet),
      titre: ou(d.connexionTitre, EMAIL_CONNEXION.titre),
      corps: lignes(d.connexionCorps, EMAIL_CONNEXION.corps),
      bouton: ou(d.connexionBouton, EMAIL_CONNEXION.bouton),
    } satisfies ModeleEmail,
    etudiantOui: {
      sujet: ou(d.etudiantOuiSujet, EMAIL_ETUDIANT_OUI.sujet),
      titre: ou(d.etudiantOuiTitre, EMAIL_ETUDIANT_OUI.titre),
      corps: lignes(d.etudiantOuiCorps, EMAIL_ETUDIANT_OUI.corps),
      bouton: ou(d.etudiantOuiBouton, EMAIL_ETUDIANT_OUI.bouton),
    } satisfies ModeleEmail,
    etudiantNon: {
      sujet: ou(d.etudiantNonSujet, EMAIL_ETUDIANT_NON.sujet),
      titre: ou(d.etudiantNonTitre, EMAIL_ETUDIANT_NON.titre),
      corps: lignes(d.etudiantNonCorps, EMAIL_ETUDIANT_NON.corps),
      bouton: ou(d.etudiantNonBouton, EMAIL_ETUDIANT_NON.bouton),
    } satisfies ModeleEmail,
  };
}
