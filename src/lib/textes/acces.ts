import { textes } from "@/lib/textes";

/**
 * Les écrans d'accès secondaires : mot de passe oublié, réinitialisation,
 * confirmation d'adresse, désinscription. Pages serveur et formulaires
 * client y puisent ensemble, parce qu'ils se répondent phrase à phrase.
 */
export const T_ACCES = textes(
  {
    retourConnexion: "← Retour à la connexion",
    serveurMuet: "Le serveur n'a pas répondu.",
    unInstant: "Un instant…",
    emailPlaceholder: "vous@exemple.ch",

    oublieTitre: "Mot de passe oublié",
    oublieIntro: "Indiquez votre adresse : nous vous enverrons un lien pour en choisir un nouveau.",
    oublieEchec: "La demande a échoué. Réessayez.",
    mailNonConfigure: "L'envoi d'e-mails n'est pas configuré sur ce serveur : aucun message ne partira.",
    lienEnvoye: "Si un compte existe avec cette adresse, un lien vient d'y être envoyé. Il est valable une heure.",
    indesirables: "Pensez à regarder vos courriers indésirables.",
    adresseEmail: "Adresse e-mail",
    envoyerLien: "Envoyer le lien",

    resetTitre: "Nouveau mot de passe",
    resetIntro: "Choisissez un mot de passe. Ce lien ne fonctionne qu'une fois.",
    pasIdentiques: "Les deux mots de passe ne correspondent pas.",
    resetEchec: "La réinitialisation a échoué.",
    lienIncomplet: "Ce lien est incomplet.",
    demanderNouveau: "Demandez-en un nouveau",
    motDePasseModifie: "Mot de passe modifié. Vous allez être redirigé vers la connexion.",
    nouveauMotDePasse: "Nouveau mot de passe",
    huitCaracteres: "Huit caractères minimum.",
    confirmation: "Confirmation",
    changerMotDePasse: "Changer mon mot de passe",

    verifTitre: "Confirmation de l'adresse",
    lienInvalide: "Ce lien est invalide ou a expiré.",
    verifEnCours: "Vérification en cours…",
    adresseConfirmee: "Votre adresse est confirmée. Vous pourrez récupérer votre mot de passe en cas d'oubli.",
    ouvrirPinAI: "Ouvrir PinAI",
    nouveauLienParametres: "Connectez-vous et demandez un nouveau lien depuis vos paramètres.",

    desinscriptionMeta: "Désinscription",
    desinscritTitre: "C'est noté",
    desinscritIntro:
      "Vous ne recevrez plus d'annonces. Les messages liés à votre compte, comme la réinitialisation du mot de passe, continuent de partir.",
    lienNonValableTitre: "Lien non valable",
    lienNonValableIntro: "Ce lien est incomplet ou périmé. Vous pouvez couper les annonces depuis vos paramètres.",
    ouvrirParametres: "Ouvrir mes paramètres",
  },
  {
    retourConnexion: "← Back to sign in",
    serveurMuet: "The server didn't respond.",
    unInstant: "One moment…",
    emailPlaceholder: "you@example.com",

    oublieTitre: "Forgotten password",
    oublieIntro: "Enter your email and we'll send you a link to choose a new one.",
    oublieEchec: "The request failed. Please try again.",
    mailNonConfigure: "Email sending isn't set up on this server: no message will go out.",
    lienEnvoye: "If an account exists for this address, we've just sent it a link. It's valid for one hour.",
    indesirables: "Remember to check your spam folder.",
    adresseEmail: "Email address",
    envoyerLien: "Send the link",

    resetTitre: "New password",
    resetIntro: "Choose a password. This link only works once.",
    pasIdentiques: "The two passwords don't match.",
    resetEchec: "The reset failed.",
    lienIncomplet: "This link is incomplete.",
    demanderNouveau: "Request a new one",
    motDePasseModifie: "Password changed. Taking you to sign in.",
    nouveauMotDePasse: "New password",
    huitCaracteres: "At least eight characters.",
    confirmation: "Confirm password",
    changerMotDePasse: "Change my password",

    verifTitre: "Email confirmation",
    lienInvalide: "This link is invalid or has expired.",
    verifEnCours: "Checking…",
    adresseConfirmee: "Your email is confirmed. You can now recover your password if you forget it.",
    ouvrirPinAI: "Open PinAI",
    nouveauLienParametres: "Sign in and request a new link from your settings.",

    desinscriptionMeta: "Unsubscribe",
    desinscritTitre: "Done",
    desinscritIntro:
      "You won't receive any more announcements. Messages about your account, such as password resets, will still be sent.",
    lienNonValableTitre: "Invalid link",
    lienNonValableIntro: "This link is incomplete or has expired. You can turn off announcements from your settings.",
    ouvrirParametres: "Open my settings",
  },
);
