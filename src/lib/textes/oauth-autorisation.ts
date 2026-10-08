import { textes } from "@/lib/textes";

/**
 * L'écran de consentement OAuth. Une portée inconnue s'affiche par son nom
 * technique plutôt que de disparaître : on ne cache rien de ce qu'une
 * application demande.
 */
export const T_OAUTH_AUTORISATION = textes(
  {
    metaTitre: "Autoriser une application",
    portees: {
      "ai.generate": "Utiliser votre abonnement PinAI pour générer des réponses",
      "profile.read": "Lire votre nom et votre adresse e-mail",
      "team.read": "Voir les équipes auxquelles vous appartenez",
      "team_knowledge.read": "Consulter les connaissances internes des équipes autorisées",
    } as Record<string, string>,
    demandeInvalide: "Cette demande d'autorisation est invalide. Relancez PinCode depuis votre terminal.",
    surtitre: "APPLICATION CONNECTÉE",
    autoriserNom: (nom: string) => `Autoriser ${nom}`,
    connecteEnTantQue: "Connecté en tant que ",
    demande: ". Cette application demande :",
    rassurance: "PinCode ne reçoit jamais votre mot de passe. Vous pourrez révoquer cet accès depuis vos paramètres.",
    autoriser: "Autoriser",
    refuser: "Refuser",
    impossibleTitre: "Connexion impossible",
    retour: "Retour à PinAI",
  },
  {
    metaTitre: "Authorise an application",
    portees: {
      "ai.generate": "Use your PinAI subscription to generate replies",
      "profile.read": "Read your name and email address",
      "team.read": "See the teams you belong to",
      "team_knowledge.read": "Read the internal knowledge of authorised teams",
    },
    demandeInvalide: "This authorisation request is invalid. Restart PinCode from your terminal.",
    surtitre: "CONNECTED APPLICATION",
    autoriserNom: (nom: string) => `Authorise ${nom}`,
    connecteEnTantQue: "Signed in as ",
    demande: ". This application is asking to:",
    rassurance: "PinCode never receives your password. You can revoke this access from your settings.",
    autoriser: "Authorise",
    refuser: "Deny",
    impossibleTitre: "Unable to connect",
    retour: "Back to PinAI",
  },
);
