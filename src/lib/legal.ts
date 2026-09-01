/**
 * Documents légaux servis par défaut.
 *
 * Ils sont éditables depuis la console (volet Contenu → Documents légaux).
 * Les mentions « [À COMPLÉTER : … ] » signalent ce qui ne peut pas être
 * déduit du code : coordonnées de l'association, hébergeur, responsable.
 * Elles doivent être remplacées avant toute ouverture au public — mieux vaut
 * un texte visiblement incomplet qu'une affirmation fausse.
 */

const TODO = (what: string) => `[À COMPLÉTER : ${what}]`;

export type LegalSection = {
  h: string;
  paras: string[];
  list: string[] | null;
};

export type LegalDoc = {
  label: string;
  title: string;
  updated: string;
  sections: LegalSection[];
};

export const DOCS: Record<string, LegalDoc> = {
  privacy: {
    label: "Confidentialité",
    title: "Politique de confidentialité",
    updated: TODO("date de mise à jour"),
    sections: [
      {
        h: "Qui traite vos données",
        paras: [
          `PinAI est un service de l'association PinStudio (pinstudio.ch), accessible à l'adresse ai.pinstudio.ch. Pour toute question relative à vos données : contact@pinstudio.ch.`,
        ],
        list: null,
      },
      {
        h: "Ce que nous collectons",
        paras: [
          "Trois catégories de données : les informations de compte que vous nous donnez, le contenu de vos conversations, et des données techniques nécessaires au fonctionnement du service.",
        ],
        list: [
          "Compte : adresse e-mail, nom affiché, mot de passe sous forme d'empreinte (jamais en clair).",
          "Contenu : vos messages, les images que vous y joignez, les réponses de l'assistant, et les notes de mémoire qu'il en tire.",
          "Usage : volume de jetons consommé par appel, horodatage, et journaux d'erreur du serveur.",
          "Paiement : si vous souscrivez un abonnement, un identifiant client Stripe. Aucune donnée de carte bancaire ne transite par nos serveurs ni n'est stockée chez nous.",
        ],
      },
      {
        h: "La mémoire de l'assistant",
        paras: [
          "PinAI enregistre, au fil des échanges, de courtes notes sur ce qui reste vrai de vous : préférences de forme, contexte professionnel, contraintes explicites. Ces notes sont rattachées à votre compte et injectées dans chaque requête au modèle.",
          "Vous pouvez les consulter en toutes lettres, les corriger, les supprimer une par une ou toutes à la fois, et couper entièrement la mémoire, depuis le panneau « Mémoire » de l'application et l'onglet du même nom dans vos paramètres.",
        ],
        list: null,
      },
      {
        h: "Ce que nous n'en faisons pas",
        paras: [
          "Vos conversations ne servent pas à entraîner de modèle, ni le nôtre ni celui d'un tiers. Nous ne vendons ni ne louons aucune donnée personnelle, et nous n'affichons pas de publicité.",
        ],
        list: null,
      },
      {
        h: "Durée de conservation",
        paras: [
          "Une conversation supprimée l'est immédiatement et définitivement, ses messages avec. Il en va de même des notes de mémoire. La suppression de votre compte, possible depuis vos paramètres, efface l'ensemble des contenus associés, hors obligations comptables légales portant sur les factures.",
          "Les relevés de consommation de jetons sont conservés pour la facturation et le suivi des quotas.",
        ],
        list: null,
      },
      {
        h: "Sous-traitants",
        paras: [
          "Le service repose sur un petit nombre de prestataires. La liste détaillée figure dans le document « Sous-traitants ».",
          `Point important : vos messages sont transmis à OpenRouter, qui les achemine vers le fournisseur du modèle utilisé. Le traitement peut donc avoir lieu hors de Suisse et hors de l'Union européenne. ${TODO("préciser le modèle retenu et la localisation annoncée par son fournisseur, ou retirer cette réserve si vous vous engagez sur une région")}`,
        ],
        list: null,
      },
      {
        h: "Vos droits",
        paras: [
          "Vous pouvez consulter, corriger, exporter ou faire supprimer vos données à tout moment depuis les paramètres du compte, ou en nous écrivant. Conformément à la LPD suisse et, le cas échéant, au RGPD, vous disposez également d'un droit d'opposition et d'un droit de réclamation auprès de l'autorité compétente — en Suisse, le Préposé fédéral à la protection des données et à la transparence.",
        ],
        list: null,
      },
    ],
  },

  terms: {
    label: "Conditions d'utilisation",
    title: "Conditions générales d'utilisation",
    updated: TODO("date de mise à jour"),
    sections: [
      {
        h: "Objet",
        paras: [
          "Les présentes conditions régissent l'accès au service PinAI, édité par l'association PinStudio. La création d'un compte vaut acceptation sans réserve de ces conditions.",
        ],
        list: null,
      },
      {
        h: "Compte et usage",
        paras: [
          "Le compte est personnel. Vous êtes responsable de la confidentialité de vos identifiants.",
        ],
        list: [
          "Vous êtes responsable de ce que vous transmettez à l'assistant, textes comme images, et devez disposer des droits nécessaires.",
          "Le contournement des limites d'usage par des moyens automatisés entraîne la suspension du compte.",
          "Le service ne doit pas être utilisé pour produire des contenus illicites ou portant atteinte aux droits de tiers.",
        ],
      },
      {
        h: "Limites d'usage",
        paras: [
          "Chaque forfait inclut un volume mensuel de traitement, exprimé en pourcentage d'usage dans l'application. Une fois ce volume atteint, l'envoi de nouveaux messages est suspendu jusqu'au renouvellement, le premier du mois. Aucun dépassement n'est facturé sans votre accord.",
        ],
        list: null,
      },
      {
        h: "Abonnement et facturation",
        paras: [
          "Les forfaits payants sont facturés d'avance par Stripe, mensuellement ou annuellement. Le changement de forfait et la résiliation se font depuis le portail client accessible dans vos paramètres. La résiliation prend effet à la fin de la période en cours, sans remboursement du temps restant sauf disposition légale contraire.",
        ],
        list: null,
      },
      {
        h: "Disponibilité",
        paras: [
          "Le service est fourni en l'état, sans engagement contractuel de niveau de service. Les interruptions connues sont publiées sur la page de statut.",
        ],
        list: null,
      },
      {
        h: "Responsabilité",
        paras: [
          "PinAI produit des réponses générées automatiquement, susceptibles de contenir des erreurs. Il vous appartient de vérifier toute information avant de l'utiliser. L'association ne saurait être tenue responsable des conséquences d'un usage de ces réponses ; sa responsabilité est en tout état de cause limitée aux sommes versées au cours des douze derniers mois.",
        ],
        list: null,
      },
      {
        h: "Droit applicable",
        paras: [
          `Ces conditions sont soumises au droit suisse. Le for juridique est ${TODO("commune du siège de l'association")}, sous réserve des dispositions impératives protégeant les consommateurs.`,
        ],
        list: null,
      },
    ],
  },

  imprint: {
    label: "Mentions légales",
    title: "Mentions légales",
    updated: TODO("date de mise à jour"),
    sections: [
      {
        h: "Éditeur",
        paras: [
          `PinStudio, association de droit suisse au sens des articles 60 et suivants du Code civil.`,
          `Adresse : Route de la Crête Blanche 28A, 3977 Granges, Suisse`,
        ],
        list: null,
      },
      {
        h: "Contact",
        paras: [
          `Site de l'association : pinstudio.ch — Service : ai.pinstudio.ch`,
          `Responsable de la publication : Mathys Cerdeira, président de PinStudio`,
          `Contact : contact@pinstudio.ch — Les messages automatiques du service sont envoyés depuis noreply@pinstudio.ch, adresse qui ne reçoit pas de réponse.`,
        ],
        list: null,
      },
      {
        h: "Hébergement",
        paras: [
          `L'application est hébergée par l'association elle-même, sur ses propres serveurs, dans ses locaux à Granges (Suisse). Aucun hébergeur tiers n'intervient.`,
        ],
        list: null,
      },
      {
        h: "Propriété intellectuelle",
        paras: [
          "L'ensemble des éléments du site — textes, interface, identité visuelle, code — est la propriété de l'association PinStudio, à l'exception des contenus transmis par les utilisateurs, qui en conservent l'entière propriété.",
        ],
        list: null,
      },
    ],
  },

  subprocessors: {
    label: "Sous-traitants",
    title: "Liste des sous-traitants",
    updated: TODO("date de mise à jour"),
    sections: [
      {
        h: "Infrastructure",
        paras: [
          "Ces prestataires hébergent ou traitent des données nécessaires au fonctionnement du service.",
        ],
        list: [
          "Hébergement applicatif : aucun prestataire. L'application tourne sur les serveurs de l'association, dans ses locaux à Granges (Suisse).",
          "Base de données : Neon (Postgres géré). Les conversations, la mémoire et les comptes y sont stockés.",
        ],
      },
      {
        h: "Traitement des messages",
        paras: [
          "Vos messages et les images que vous joignez sont transmis à OpenRouter, qui les achemine vers le fournisseur du modèle de langage retenu. Ce traitement peut avoir lieu hors de Suisse.",
          "Nous ne transmettons ni votre nom ni votre adresse e-mail avec vos messages : seuls le contenu de la conversation et les notes de mémoire nécessaires à la réponse sont envoyés.",
        ],
        list: null,
      },
      {
        h: "Support et facturation",
        paras: [
          "Ces prestataires accèdent uniquement aux données de compte, jamais au contenu des conversations.",
        ],
        list: [
          "Stripe — paiements, abonnements et factures.",
          "SMTP2GO — e-mails transactionnels : confirmation d'adresse et réinitialisation de mot de passe.",
        ],
      },
      {
        h: "Notification des changements",
        paras: [
          "Toute addition à cette liste est annoncée aux comptes actifs avant sa prise d'effet.",
        ],
        list: null,
      },
    ],
  },
};

export const DOC_KEYS = Object.keys(DOCS);
