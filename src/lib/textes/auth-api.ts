import { textes } from "@/lib/textes";

/**
 * Les erreurs que renvoient les routes d'inscription et de récupération, et
 * que les formulaires affichent telles quelles. Les messages de Zod ne sont
 * jamais transmis : ils sortent en anglais technique, quelle que soit la
 * langue de la personne.
 */
export const T_AUTH_API = textes(
  {
    tropDeComptes: "Trop de comptes créés depuis cette connexion. Réessayez plus tard.",
    captchaEchoue: "La vérification anti-robot a échoué. Rechargez la page et réessayez.",
    motDePasseCourt: "Le mot de passe doit faire au moins 8 caractères.",
    adresseInvalide: "Adresse invalide.",
    requeteInvalide: "Requête invalide.",
    compteExistant: "Un compte existe déjà avec cette adresse.",
    tropDeDemandes: "Trop de demandes. Réessayez dans un moment.",
    tropDeTentatives: "Trop de tentatives. Réessayez plus tard.",
    lienExpireRedemander: "Ce lien est invalide ou a expiré. Demandez-en un nouveau.",
    lienInvalide: "Lien invalide.",
    lienExpire: "Ce lien est invalide ou a expiré.",
    nonConnecte: "Non connecté.",
    lienDejaEnvoye: "Un lien vient d'être envoyé. Regardez vos courriers indésirables avant d'en redemander un.",
    compteIntrouvable: "Compte introuvable.",
    captchaPatience: "Trop de tentatives. Patientez un instant.",
  },
  {
    tropDeComptes: "Too many accounts created from this connection. Please try again later.",
    captchaEchoue: "The bot check failed. Reload the page and try again.",
    motDePasseCourt: "Your password must be at least 8 characters.",
    adresseInvalide: "Invalid email address.",
    requeteInvalide: "Invalid request.",
    compteExistant: "An account already exists with this email.",
    tropDeDemandes: "Too many requests. Please try again shortly.",
    tropDeTentatives: "Too many attempts. Please try again later.",
    lienExpireRedemander: "This link is invalid or has expired. Request a new one.",
    lienInvalide: "Invalid link.",
    lienExpire: "This link is invalid or has expired.",
    nonConnecte: "Not signed in.",
    lienDejaEnvoye: "A link has just been sent. Check your spam folder before asking for another.",
    compteIntrouvable: "Account not found.",
    captchaPatience: "Too many attempts. Please wait a moment.",
  },
);
