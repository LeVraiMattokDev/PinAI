/** Documents légaux, repris tels quels de la maquette PinAI Legal. */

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
    updated: "12 août 2026",
    sections: [
      {
        h: "Ce que nous collectons",
        paras: [
          "PinAI collecte trois catégories de données : les informations de compte que vous nous donnez, le contenu de vos conversations, et des données d'usage techniques nécessaires au fonctionnement du service.",
        ],
        list: [
          "Compte : adresse e-mail, nom affiché, langue, moyen de paiement (traité par notre prestataire, jamais stocké chez nous).",
          "Contenu : vos messages, les images que vous y joignez, les réponses de l'assistant, et les notes de mémoire qu'il en tire.",
          "Usage : horodatage des requêtes, volume consommé, journaux d'erreur conservés 30 jours.",
        ],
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
          "Une conversation supprimée l'est immédiatement et définitivement, ses messages avec. Il en va de même des notes de mémoire, effaçables une par une ou d'un bloc. La suppression d'un compte entraîne l'effacement de l'ensemble des contenus associés, hors obligations comptables légales portant sur les factures.",
        ],
        list: null,
      },
      {
        h: "Sous-traitants",
        paras: [
          "Nous faisons appel à un nombre restreint de prestataires, tous soumis à un accord de traitement des données.",
        ],
        list: [
          "Hébergement : Exoscale, centres de données à Genève et Zurich (Suisse).",
          "Paiements : Stripe Payments Europe.",
          "E-mails transactionnels : Postmark.",
          "Fournisseur de modèle de langage : traitement en Union européenne, sans conservation des requêtes.",
        ],
      },
      {
        h: "Vos droits",
        paras: [
          "Vous pouvez consulter, corriger, exporter ou faire supprimer vos données à tout moment depuis les paramètres du compte, ou en nous écrivant. Conformément à la LPD suisse et au RGPD, vous disposez également d'un droit d'opposition et d'un droit de réclamation auprès de l'autorité compétente.",
        ],
        list: null,
      },
    ],
  },
  terms: {
    label: "Conditions d'utilisation",
    title: "Conditions générales d'utilisation",
    updated: "12 août 2026",
    sections: [
      {
        h: "Objet",
        paras: [
          "Les présentes conditions régissent l'accès au service PinAI, édité par PinAI Sàrl. La création d'un compte vaut acceptation sans réserve de ces conditions.",
        ],
        list: null,
      },
      {
        h: "Compte et usage",
        paras: [
          "Le compte est personnel. Le partage d'identifiants entre plusieurs personnes est réservé au forfait Studio, dans la limite du nombre de sièges souscrits.",
        ],
        list: [
          "Vous êtes responsable de ce que vous transmettez à l'assistant, textes comme images, et devez disposer des droits nécessaires.",
          "Le contournement des limites de quota par des moyens automatisés entraîne la suspension du compte.",
          "Le service ne doit pas être utilisé pour produire des contenus illicites ou portant atteinte aux droits de tiers.",
        ],
      },
      {
        h: "Abonnement et facturation",
        paras: [
          "Les forfaits sont facturés d'avance, mensuellement ou annuellement. Le changement de forfait prend effet immédiatement, la différence étant calculée au prorata. La résiliation est possible à tout moment et prend effet à la fin de la période en cours, sans remboursement du temps restant sauf disposition légale contraire.",
        ],
        list: null,
      },
      {
        h: "Disponibilité",
        paras: [
          "Nous visons une disponibilité de 99,9 % hors maintenances annoncées. Les interruptions sont publiées sur la page de statut. Aucun engagement contractuel de niveau de service n'est pris en dehors du forfait Studio.",
        ],
        list: null,
      },
      {
        h: "Responsabilité",
        paras: [
          "PinAI produit des réponses générées automatiquement, susceptibles de contenir des erreurs. Il vous appartient de vérifier toute information avant de l'utiliser. Notre responsabilité est limitée au montant des sommes versées au cours des douze derniers mois.",
        ],
        list: null,
      },
      {
        h: "Droit applicable",
        paras: [
          "Ces conditions sont soumises au droit suisse. Le for juridique est à Lausanne, sous réserve des dispositions impératives protégeant les consommateurs.",
        ],
        list: null,
      },
    ],
  },
  imprint: {
    label: "Mentions légales",
    title: "Mentions légales",
    updated: "3 mars 2026",
    sections: [
      {
        h: "Éditeur",
        paras: [
          "PinAI Sàrl, avenue de la Gare 12, 1003 Lausanne, Suisse. Inscrite au registre du commerce du canton de Vaud sous le numéro CHE-412.887.401. Capital social : 20 000 CHF.",
        ],
        list: null,
      },
      {
        h: "Direction et contact",
        paras: [
          "Directrice de la publication : Camille Moreau. Contact général : bonjour@pinai.ch. Questions juridiques : legal@pinai.ch.",
        ],
        list: null,
      },
      {
        h: "Hébergement",
        paras: [
          "Exoscale (Akenes SA), boulevard de Grancy 19A, 1006 Lausanne, Suisse. Données hébergées en Suisse.",
        ],
        list: null,
      },
      {
        h: "Propriété intellectuelle",
        paras: [
          "L'ensemble des éléments du site — textes, interface, identité visuelle, code — est la propriété de PinAI Sàrl, à l'exception des contenus publiés par les utilisateurs, qui en conservent l'entière propriété.",
        ],
        list: null,
      },
    ],
  },
  subprocessors: {
    label: "Sous-traitants",
    title: "Liste des sous-traitants",
    updated: "12 août 2026",
    sections: [
      {
        h: "Infrastructure",
        paras: [
          "Ces prestataires hébergent ou traitent des données nécessaires au fonctionnement du service.",
        ],
        list: [
          "Exoscale (Suisse) — hébergement applicatif et base de données.",
          "Cloudflare (États-Unis / Union européenne) — protection réseau et distribution des ressources statiques.",
          "Backblaze B2 (Union européenne) — sauvegardes chiffrées, conservation 30 jours.",
        ],
      },
      {
        h: "Traitement des requêtes",
        paras: [
          "Le modèle de langage utilisé pour générer les réponses est opéré dans l'Union européenne. Les requêtes ne sont pas conservées par le fournisseur et ne servent pas à l'entraînement.",
        ],
        list: null,
      },
      {
        h: "Support et facturation",
        paras: [
          "Ces prestataires accèdent uniquement aux données de compte, jamais au contenu des conversations.",
        ],
        list: [
          "Stripe Payments Europe (Irlande) — paiements et factures.",
          "Postmark (États-Unis) — e-mails transactionnels.",
          "Plausible Analytics (Union européenne) — mesure d'audience sans cookie.",
        ],
      },
      {
        h: "Notification des changements",
        paras: [
          "Toute addition à cette liste est annoncée par e-mail aux clients actifs au moins trente jours avant sa prise d'effet.",
        ],
        list: null,
      },
    ],
  },
};

export const DOC_KEYS = Object.keys(DOCS);
