/**
 * Les e-mails livrés avec l'application, et la substitution des mentions.
 *
 * Ce fichier ne dépend de rien : il sert de valeur par défaut au document
 * « E-mails » de la console, et `remplacer` y est testable sans base ni SMTP.
 */

export type ModeleEmail = {
  sujet: string;
  titre: string;
  /** Un paragraphe par entrée. */
  corps: string[];
  bouton: string;
};

/**
 * Remplace les mentions entre accolades par ce qu'on lui donne.
 *
 *   remplacer("Depuis {appareil}.", { appareil: "Chrome sur Windows" })
 *
 * Une mention sans valeur disparaît plutôt que de s'afficher telle quelle :
 * quelqu'un qui écrit `{adresse}` alors que l'adresse est inconnue préfère
 * une phrase incomplète à une accolade dans sa boîte de réception. Et la
 * ponctuation qui la précède part avec elle, pour ne pas laisser
 * « depuis l'adresse , le 3 septembre ».
 */
export function remplacer(
  texte: string,
  valeurs: Record<string, string | null | undefined>,
): string {
  return texte
    .replace(/[ ,;:—-]*\{(\w+)\}/g, (entier, cle: string) => {
      const valeur = valeurs[cle];
      if (valeur === undefined || valeur === null || valeur === "") return "";
      // On rend la ponctuation qui précédait la mention, elle avait un sens.
      const avant = entier.slice(0, entier.indexOf("{"));
      return avant + valeur;
    })
    // Seulement le point et la virgule : en français, « ! », « ? », « ; » et
    // « : » veulent l'espace qui les précède, et le retirer ferait une faute
    // de typographie dans chaque e-mail.
    .replace(/\s+([.,])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export const EMAIL_PIED = "PinStudio · ai.pinstudio.ch";

export const EMAIL_VERIFICATION: ModeleEmail = {
  sujet: "Confirmez votre adresse e-mail",
  titre: "Bienvenue sur PinAI",
  corps: [
    "Confirmez votre adresse pour sécuriser votre compte et pouvoir récupérer votre mot de passe en cas d'oubli.",
    "Ce lien est valable sept jours.",
  ],
  bouton: "Confirmer mon adresse",
};

export const EMAIL_MOT_DE_PASSE: ModeleEmail = {
  sujet: "Réinitialiser votre mot de passe PinAI",
  titre: "Réinitialiser votre mot de passe",
  corps: [
    "Vous avez demandé un nouveau mot de passe. Ce lien est valable une heure et ne fonctionne qu'une fois.",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.",
  ],
  bouton: "Choisir un nouveau mot de passe",
};

export const EMAIL_ETUDIANT_OUI: ModeleEmail = {
  sujet: "Votre tarif étudiant est accordé",
  titre: "C'est accordé",
  corps: [
    "Votre demande de tarif étudiant a été acceptée : la remise s'applique dès votre prochaine souscription, sur les forfaits qui la portent et au tarif mensuel. Elle ne se cumule pas avec la réduction du paiement à l'année — c'est l'une ou l'autre, au choix.",
    "Elle court jusqu'au {fin}. Passé cette date, déposez une attestation à jour depuis la page Tarifs et le tarif repart pour un an.",
    "Si vous êtes déjà abonné au plein tarif, écrivez-nous : nous ferons le nécessaire.",
  ],
  bouton: "Voir les tarifs",
};

export const EMAIL_ETUDIANT_NON: ModeleEmail = {
  sujet: "Votre demande de tarif étudiant",
  titre: "Nous n'avons pas pu accorder la remise",
  corps: [
    "Votre demande de tarif étudiant n'a pas été retenue. {motif}",
    "Vous pouvez en déposer une nouvelle depuis la page Tarifs, avec les éléments qui manquaient.",
  ],
  bouton: "Refaire une demande",
};

export const EMAIL_CONNEXION: ModeleEmail = {
  sujet: "Nouvelle connexion à votre compte PinAI",
  titre: "Une nouvelle connexion",
  corps: [
    "Votre compte PinAI vient d'être ouvert depuis {appareil}, le {date}, depuis l'adresse {adresse}.",
    "Si c'était vous, il n'y a rien à faire.",
    "Sinon, changez votre mot de passe et fermez cette session : la liste des appareils connectés est dans vos paramètres, et chacun se déconnecte d'un bouton.",
  ],
  bouton: "Voir les appareils connectés",
};

/**
 * Les mêmes e-mails en anglais, pour les comptes qui ont choisi l'anglais.
 *
 * Ils ne passent pas par la console : celle-ci n'édite que le français, et
 * un texte retouché en français ne doit pas laisser l'anglais dire autre
 * chose sans qu'on le voie. Changer un modèle ci-dessus, c'est changer
 * celui-ci dans le même commit.
 */
export const EMAILS_EN = {
  pied: "PinStudio · ai.pinstudio.ch",
  verification: {
    sujet: "Confirm your email address",
    titre: "Welcome to PinAI",
    corps: [
      "Confirm your address to secure your account and to be able to reset your password if you forget it.",
      "This link is valid for seven days.",
    ],
    bouton: "Confirm my address",
  } satisfies ModeleEmail,
  motDePasse: {
    sujet: "Reset your PinAI password",
    titre: "Reset your password",
    corps: [
      "You asked for a new password. This link is valid for one hour and works only once.",
      "If you didn't ask for this, ignore this email: your password stays the same.",
    ],
    bouton: "Choose a new password",
  } satisfies ModeleEmail,
  etudiantOui: {
    sujet: "Your student price is approved",
    titre: "Approved",
    corps: [
      "Your student price request has been accepted: the discount applies from your next subscription, on eligible plans and monthly billing. It can't be combined with the yearly discount; it's one or the other, your choice.",
      "It runs until {fin}. After that date, upload an up-to-date certificate from the Pricing page and it starts again for a year.",
      "If you already pay the full price, write to us and we'll sort it out.",
    ],
    bouton: "See pricing",
  } satisfies ModeleEmail,
  etudiantNon: {
    sujet: "Your student price request",
    titre: "We couldn't approve the discount",
    corps: [
      "Your student price request wasn't approved. {motif}",
      "You can send a new one from the Pricing page, with what was missing.",
    ],
    bouton: "Request again",
  } satisfies ModeleEmail,
  connexion: {
    sujet: "New sign-in to your PinAI account",
    titre: "A new sign-in",
    corps: [
      "Your PinAI account was just opened from {appareil}, on {date}, from the address {adresse}.",
      "If it was you, there's nothing to do.",
      "If not, change your password and close that session: the list of signed-in devices is in your settings, and each one signs out with one button.",
    ],
    bouton: "See signed-in devices",
  } satisfies ModeleEmail,
};

/** Ce que le gabarit écrit autour du modèle, dans les deux langues. */
export const GABARIT = {
  fr: {
    lienSecours: "Si le bouton ne fonctionne pas, copiez ce lien :",
    desinscription: "Ne plus recevoir ces annonces",
    invitationSujet: (equipe: string) => `Invitation à rejoindre ${equipe} sur PinAI`,
    invitationTitre: (equipe: string) => `Vous êtes invité·e dans ${equipe}`,
    invitationCorps: [
      "Vous avez reçu un accès à l'équipe et à ses connaissances partagées.",
      "Connectez-vous avec cette adresse e-mail, ou créez votre compte PinAI, puis acceptez l'invitation.",
    ],
    invitationBouton: "Rejoindre l'équipe",
  },
  en: {
    lienSecours: "If the button doesn't work, copy this link:",
    desinscription: "Stop receiving these announcements",
    invitationSujet: (equipe: string) => `Invitation to join ${equipe} on PinAI`,
    invitationTitre: (equipe: string) => `You're invited to ${equipe}`,
    invitationCorps: [
      "You've been given access to the team and its shared knowledge.",
      "Sign in with this email address, or create your PinAI account, then accept the invitation.",
    ],
    invitationBouton: "Join the team",
  },
};
