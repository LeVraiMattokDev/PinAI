/**
 * Documents légaux servis par défaut.
 *
 * Ils font foi tels qu'écrits ici : ils ne sont plus éditables depuis la
 * console, dont une copie enregistrée en base masquait une révision plus
 * récente du code.
 *
 * Ce qu'ils affirment doit rester vrai. Si l'hébergement, le siège ou le
 * traitement des messages changent, ces textes changent avec — et la date de
 * mise à jour avec eux.
 */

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
    updated: "7 octobre 2026",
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
          "Usage : volume consommé par message, horodatage, et journaux d'erreur du serveur.",
          "Paiement : si vous souscrivez un abonnement, un identifiant client Stripe. Aucune donnée de carte bancaire ne transite par nos serveurs ni n'est stockée chez nous.",
          "PinBot, si votre forfait l'inclut : le fil avec le bot, ses notes, ses routines, le journal de ce qu'il a fait, et le dossier et le profil de navigateur de son ordinateur — y compris les connexions aux sites que vous y avez ouvertes.",
        ],
      },
      {
        h: "PinBot, l'agent en arrière-plan",
        paras: [
          "PinBot agit pour vous, à votre demande ou selon les routines que vous lui confiez, même quand l'application est fermée. Avant d'envoyer un message, de payer, de publier, de supprimer ou de soumettre un formulaire, il s'arrête et vous demande votre accord.",
          "Son ordinateur tourne sur les serveurs de l'association, isolé du reste du service, avec un accès limité à Internet public. Les mots de passe que vous y saisissez en prenant la main ne passent jamais par l'assistant.",
          "Pour travailler, PinBot transmet au prestataire qui fait tourner le modèle ce qu'il lit : vos demandes, ses notes, le texte des pages qu'il consulte, le résultat de ses commandes et, avec un assistant qui lit les images, des captures de son écran.",
        ],
        list: null,
      },
      {
        h: "La mémoire de l'assistant",
        paras: [
          "PinAI enregistre, au fil des échanges, de courtes notes sur ce qui reste vrai de vous : préférences de forme, contexte professionnel, contraintes explicites. Ces notes sont rattachées à votre compte et jointes à chaque question que vous posez.",
          "Vous pouvez les consulter en toutes lettres, les corriger, les supprimer une par une ou toutes à la fois, et couper entièrement la mémoire, depuis le panneau « Mémoire » de l'application et l'onglet du même nom dans vos paramètres.",
        ],
        list: null,
      },
      {
        h: "Ce que nous n'en faisons pas",
        paras: [
          "Vos conversations ne servent pas à entraîner d'intelligence artificielle, ni la nôtre ni celle d'un tiers. Nous ne vendons ni ne louons aucune donnée personnelle, et nous n'affichons pas de publicité.",
        ],
        list: null,
      },
      {
        h: "Cookies et mesure d'audience",
        paras: [
          "Le service dépose deux sortes de cookies. Les premiers sont indispensables : ils maintiennent votre session ouverte et protègent les formulaires. Ils ne se refusent pas, parce que sans eux il n'y a pas de connexion possible.",
          "Les seconds servent à la mesure d'audience, par Google Analytics, et ne concernent que le site vitrine : quelles pages sont lues, dans quel ordre, depuis quel type d'appareil. Ils ne partent qu'après votre accord explicite, demandé à votre première visite ; tant que vous n'avez rien accepté, aucune requête n'est envoyée à Google. Le contenu de vos conversations n'y figure jamais.",
          "Votre choix se change quand vous voulez, par le lien « Cookies » du pied de page.",
        ],
        list: null,
      },
      {
        h: "Durée de conservation",
        paras: [
          "Une conversation supprimée l'est immédiatement et définitivement, ses messages avec. Il en va de même des notes de mémoire. La suppression de votre compte, possible depuis vos paramètres, efface l'ensemble des contenus associés, hors obligations comptables légales portant sur les factures.",
          "Les relevés de consommation sont conservés pour la facturation et le suivi des quotas.",
          "Les données de PinBot, ordinateur compris, sont effacées dès la fin effective de votre abonnement et à la suppression de votre compte. Si vous perdez l'accès autrement — un siège d'équipe retiré, par exemple —, elles sont effacées au bout de vingt-quatre heures. Un échec de paiement que le prestataire de paiement réessaie n'efface rien.",
        ],
        list: null,
      },
      {
        h: "Sous-traitants",
        paras: [
          "Le service repose sur un petit nombre de prestataires. La liste détaillée figure dans le document « Sous-traitants ».",
          `Point important : la rédaction des réponses est confiée à un prestataire externe, à qui vos messages sont transmis. Le traitement peut donc avoir lieu hors de Suisse et hors de l'Union européenne.`,
        ],
        list: null,
      },
      {
        h: "Vos droits",
        paras: [
          "Vous pouvez consulter, corriger, exporter ou faire supprimer vos données à tout moment depuis les paramètres du compte, ou en nous écrivant. Conformément à la LPD suisse et, le cas échéant, au RGPD, vous disposez également d'un droit d'opposition et d'un droit de réclamation auprès de l'autorité compétente, en Suisse, le Préposé fédéral à la protection des données et à la transparence.",
        ],
        list: null,
      },
    ],
  },

  terms: {
    label: "Conditions d'utilisation",
    title: "Conditions générales d'utilisation",
    updated: "7 octobre 2026",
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
          "Pour dessiner un sujet précis — un personnage, une personne, un lieu, une marque —, l'assistant peut chercher des images de référence sur le web et s'en inspirer. Les images obtenues restent sous votre responsabilité : vous veillez à respecter le droit à l'image des personnes représentées, les droits d'auteur et les marques, en particulier avant toute diffusion.",
        ],
      },
      {
        h: "Limites d'usage",
        paras: [
          "Chaque forfait inclut un volume hebdomadaire de traitement, exprimé en pourcentage d'usage dans l'application. Le compteur repart chaque semaine à la date anniversaire de votre compte — celle de l'abonnement s'il y en a un, sinon celle de l'inscription : quelqu'un qui s'inscrit un jeudi voit son quota repartir tous les jeudis. Les images générées se décomptent de ce même volume, selon leur coût de traitement, comme les messages.",
          "Une fois le volume atteint, l'envoi de nouveaux messages est suspendu jusqu'au cycle suivant. Aucun dépassement n'est facturé sans votre accord.",
        ],
        list: null,
      },
      {
        h: "PinBot",
        paras: [
          "Les forfaits qui l'incluent donnent accès à PinBot, un agent qui agit pour vous en arrière-plan, et le cas échéant à un ordinateur pour un nombre d'heures par mois indiqué sur la page Tarifs. Ses appels au modèle comptent dans le volume hebdomadaire du forfait.",
          "Vous restez responsable de ce que vous lui demandez, des actions que vous approuvez, et de l'usage qu'il fait des comptes auxquels vous le connectez. PinBot peut se tromper : vérifiez ce qu'il produit avant de vous en servir, comme pour toute réponse de PinAI.",
          "L'ordinateur s'éteint de lui-même après dix minutes d'inactivité, et peut être éteint à tout moment, notamment quand la capacité du service est atteinte. Son contenu est effacé à la fin de l'abonnement.",
        ],
        list: [
          "PinBot ne doit pas servir à accéder sans droit à un système, à contourner les conditions ou les protections d'un autre service, ni à envoyer des messages en masse.",
          "Son ordinateur ne doit pas servir à miner, à attaquer ou à scanner des réseaux, ni à héberger ou distribuer des contenus illicites.",
          "Un usage contraire entraîne l'arrêt immédiat de l'ordinateur et peut entraîner la suspension du compte.",
        ],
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
          "Ces conditions sont soumises au droit suisse. Le for juridique est Sierre, sous réserve des dispositions impératives protégeant les consommateurs.",
        ],
        list: null,
      },
    ],
  },

  imprint: {
    label: "Mentions légales",
    title: "Mentions légales",
    updated: "1er septembre 2026",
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
          `Site de l'association : pinstudio.ch, Service : ai.pinstudio.ch`,
          `Responsable de la publication : Mathys Cerdeira, président de PinStudio`,
          `Contact : contact@pinstudio.ch, Les messages automatiques du service sont envoyés depuis noreply@pinstudio.ch, adresse qui ne reçoit pas de réponse.`,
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
          "L'ensemble des éléments du site, textes, interface, identité visuelle, code, est la propriété de l'association PinStudio, à l'exception des contenus transmis par les utilisateurs, qui en conservent l'entière propriété.",
        ],
        list: null,
      },
    ],
  },

  subprocessors: {
    label: "Sous-traitants",
    title: "Liste des sous-traitants",
    updated: "7 octobre 2026",
    sections: [
      {
        h: "Infrastructure",
        paras: [
          "L'infrastructure est tenue par l'association elle-même. Seule la rédaction des réponses passe par un prestataire externe.",
        ],
        list: [
          "Hébergement applicatif : aucun prestataire. L'application tourne sur les serveurs de l'association, dans ses locaux à Granges (Suisse).",
          "Base de données : aucun prestataire. Le Postgres qui contient les comptes, les conversations et la mémoire tourne sur la même machine, dans les locaux de l'association.",
          "Ordinateurs de PinBot : aucun prestataire. Les conteneurs tournent sur la même machine, dans les locaux de l'association.",
        ],
      },
      {
        h: "Traitement des messages",
        paras: [
          "Vos messages et les images que vous joignez sont transmis au prestataire qui fait tourner le modèle et rédige les réponses. Ce traitement peut avoir lieu hors de Suisse, notamment aux États-Unis. Vos données ne servent jamais à entraîner une intelligence artificielle : nous ne retenons que des prestataires qui s'y engagent.",
          "Quand vous demandez une image d'un sujet précis, la demande sert aussi à une recherche web pour trouver des images de référence ; celles-ci sont transmises avec la demande au modèle qui dessine.",
          "Pour PinBot s'y ajoutent ce que le bot lit en travaillant : le texte des pages consultées, le résultat de ses commandes et, avec un assistant qui lit les images, des captures de l'écran de son ordinateur.",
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
          "Stripe, paiements, abonnements et factures.",
          "SMTP2GO, e-mails transactionnels : confirmation d'adresse et réinitialisation de mot de passe.",
        ],
      },
      {
        // Google ne figure pas dans la section précédente : celle-ci promet un
        // accès aux seules données de compte, et la mesure d'audience voit
        // exactement l'inverse — la navigation, jamais le compte.
        h: "Mesure d'audience",
        paras: [
          "Google Ireland Limited (Google Analytics) reçoit les pages consultées sur le site vitrine, et uniquement si vous avez accepté les cookies de mesure. Tant que vous n'avez rien accepté, aucune requête ne part vers Google.",
          "Ce prestataire n'a accès ni à vos conversations, ni à votre compte, ni à votre adresse e-mail. Vous pouvez revenir sur votre choix à tout moment depuis le lien « Cookies » du pied de page.",
        ],
        list: null,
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
