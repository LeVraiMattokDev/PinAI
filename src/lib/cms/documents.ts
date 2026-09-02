import type { DocSpec } from "@/lib/cms/types";
import { DOCS as LEGAL_DEFAULTS } from "@/lib/legal";
import {
  IDENTITY_PROMPT,
  MEMORY_INSTRUCTIONS,
} from "@/lib/prompt";

/**
 * Les documents éditables du site. Les valeurs par défaut reprennent le texte
 * livré avec l'application : tant que rien n'est enregistré en base, c'est ce
 * qui s'affiche.
 */

const landing: DocSpec = {
  key: "landing",
  title: "Page d'accueil",
  description: "Le premier écran, les trois arguments et l'appel final.",
  fields: [
    { kind: "text", key: "badge", label: "Étiquette au-dessus du titre" },
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "subtitle", label: "Sous-titre", rows: 3 },
    { kind: "text", key: "ctaPrimary", label: "Bouton principal" },
    { kind: "text", key: "ctaSecondary", label: "Bouton secondaire" },
    { kind: "text", key: "note", label: "Mention sous les boutons" },
    { kind: "text", key: "captionLabel", label: "Légende de la capture" },
    { kind: "text", key: "featuresTitle", label: "Titre de la section" },
    {
      kind: "list",
      key: "features",
      label: "Arguments",
      itemLabel: "argument",
      fields: [
        { kind: "text", key: "n", label: "Numéro" },
        { kind: "text", key: "title", label: "Titre" },
        { kind: "textarea", key: "body", label: "Texte", rows: 3 },
      ],
    },
    { kind: "text", key: "featuresLink", label: "Lien sous les arguments" },
    { kind: "text", key: "closingTitle", label: "Titre de clôture" },
    { kind: "textarea", key: "closingBody", label: "Texte de clôture", rows: 3 },
    { kind: "text", key: "closingCta", label: "Bouton de clôture" },
  ],
  defaults: {
    badge: "Assistant de conversation, avec mémoire",
    title: "L'assistant qui se souvient de vous",
    subtitle:
      "PinAI retient ce que vous lui dites d'une conversation à l'autre, et s'en sert pour mieux vous répondre. Vous gardez la main : la liste de ce qu'il retient est consultable, et modifiable, à tout moment.",
    ctaPrimary: "Commencer gratuitement",
    ctaSecondary: "Voir une démo",
    note: "Sans carte bancaire · Sans engagement",
    captionLabel: "capture, une conversation avec PinAI",
    featuresTitle: "Trois choses que PinAI fait bien",
    features: [
      {
        n: "01",
        title: "Une mémoire qui tient",
        body: "PinAI retient vos préférences, votre métier, vos contraintes. Vous ne réexpliquez pas votre contexte à chaque nouvelle conversation.",
      },
      {
        n: "02",
        title: "Deux vitesses",
        body: "La réponse arrive au fil de l'écriture, mot après mot. Vous lisez avant qu'il ait fini d'écrire.",
      },
      {
        n: "03",
        title: "Images et code",
        body: "Joignez une capture, il la lit et en parle. Les réponses techniques arrivent en blocs de code prêts à copier.",
      },
    ],
    featuresLink: "Voir le produit en détail →",
    closingTitle: "Arrêtez de vous répéter",
    closingBody:
      "Posez une question, dites-lui deux mots sur vous. À la conversation suivante, il s'en souviendra.",
    closingCta: "Essayer gratuitement",
  },
};

const produit: DocSpec = {
  key: "produit",
  title: "Page Produit",
  description: "Les trois blocs détaillés et les étapes de prise en main.",
  fields: [
    { kind: "text", key: "eyebrow", label: "Surtitre" },
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 4 },
    {
      kind: "list",
      key: "blocks",
      label: "Blocs",
      itemLabel: "bloc",
      fields: [
        { kind: "text", key: "n", label: "Numéro" },
        { kind: "text", key: "title", label: "Titre" },
        { kind: "textarea", key: "body", label: "Texte", rows: 3 },
        { kind: "lines", key: "items", label: "Points, un par ligne" },
        { kind: "text", key: "media", label: "Légende de l'illustration" },
      ],
    },
    { kind: "text", key: "stepsTitle", label: "Titre des étapes" },
    { kind: "text", key: "stepsIntro", label: "Introduction des étapes" },
    {
      kind: "list",
      key: "steps",
      label: "Étapes",
      itemLabel: "étape",
      fields: [
        { kind: "text", key: "n", label: "Numéro" },
        { kind: "text", key: "title", label: "Titre" },
        { kind: "textarea", key: "body", label: "Texte", rows: 3 },
      ],
    },
    { kind: "text", key: "closingTitle", label: "Titre de clôture" },
    { kind: "text", key: "closingPrimary", label: "Bouton principal" },
    { kind: "text", key: "closingSecondary", label: "Bouton secondaire" },
  ],
  defaults: {
    eyebrow: "Produit",
    title: "Une conversation qui vous connaît",
    intro:
      "Un assistant de conversation ordinaire oublie tout entre deux sessions. PinAI retient ce qui reste vrai de vous, et vous laisse décider de ce qu'il garde. Voici ce que ça donne concrètement.",
    blocks: [
      {
        n: "01",
        title: "Une mémoire que vous contrôlez",
        body: "Au fil des échanges, PinAI note ce qui reste vrai : votre langue, votre métier, vos outils, la longueur de réponse que vous préférez. Il s'en sert sans jamais vous le rappeler.",
        items: [
          "Panneau « Mémoire » : ce qu'il retient, en toutes lettres",
          "Chaque note se corrige ou se supprime",
          "Un interrupteur pour tout couper",
        ],
        media: "aperçu, le panneau Mémoire",
      },
      {
        n: "02",
        title: "Deux vitesses de réponse",
        body: "La réponse s'écrit sous vos yeux, mot après mot. Vous voyez tout de suite si elle part dans la bonne direction, et vous pouvez couper sans attendre la fin.",
        items: [
          "Réponse streamée, lisible dès le premier mot",
          "Vous lisez la réponse, pas le brouillon qui l'a précédée",
          "Le choix de l'assistant se fait message par message",
        ],
        media: "aperçu : une réponse en cours d'écriture",
      },
      {
        n: "03",
        title: "Images et code",
        body: "Joignez une capture d'écran, une photo, un schéma : PinAI les lit et en parle. Pour les questions techniques, il répond en blocs de code colorés.",
        items: [
          "Jusqu'à quatre images par message",
          "Coloration syntaxique et copie en un clic",
          "Historique conservé, conversation par conversation",
        ],
        media: "aperçu, une image commentée dans le fil",
      },
    ],
    stepsTitle: "Comment ça marche",
    stepsIntro: "Trois étapes, dont une qui se joue la semaine suivante.",
    steps: [
      {
        n: "01",
        title: "Créez un compte",
        body: "Une adresse et un mot de passe. Pas de carte bancaire : le forfait Découverte est gratuit, et la mémoire y est déjà incluse.",
      },
      {
        n: "02",
        title: "Posez votre question",
        body: "En langage courant. Joignez une image quand elle explique mieux que vous.",
      },
      {
        n: "03",
        title: "Revenez plus tard",
        body: "C'est là que ça se joue : PinAI a retenu ce qui comptait, vous reprenez la conversation sans réexpliquer votre contexte.",
      },
    ],
    closingTitle: "Posez-lui une question, ça prend deux minutes",
    closingPrimary: "Ouvrir l'app",
    closingSecondary: "Voir les tarifs",
  },
};

const tarifs: DocSpec = {
  key: "tarifs",
  title: "Page Tarifs",
  description:
    "L'introduction, le tableau comparatif et la FAQ. Les cartes de prix viennent du volet Forfaits.",
  fields: [
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 3 },
    { kind: "text", key: "tableTitle", label: "Titre du tableau comparatif" },
    {
      kind: "lines",
      key: "tableHead",
      label: "En-têtes du tableau, un par ligne",
      hint: "La première ligne reste vide : c'est la colonne des libellés.",
    },
    {
      kind: "list",
      key: "tableRows",
      label: "Lignes du tableau",
      itemLabel: "ligne",
      fields: [
        { kind: "text", key: "label", label: "Libellé" },
        {
          kind: "lines",
          key: "values",
          label: "Valeurs, une par ligne, dans l'ordre des colonnes",
        },
      ],
    },
    { kind: "textarea", key: "tableNote", label: "Note sous le tableau", rows: 3 },
    { kind: "text", key: "faqTitle", label: "Titre de la FAQ" },
    {
      kind: "list",
      key: "faq",
      label: "Questions",
      itemLabel: "question",
      fields: [
        { kind: "text", key: "q", label: "Question" },
        { kind: "textarea", key: "a", label: "Réponse", rows: 3 },
      ],
    },
  ],
  defaults: {
    title: "Tarifs",
    intro:
      "Le quota s'exprime en pourcentage d'usage mensuel, visible en permanence dans l'app. La mémoire est incluse partout, y compris sur l'offre gratuite.",
    tableTitle: "Ce que couvre le quota",
    tableHead: ["", "Découverte", "Atelier", "Studio"],
    tableRows: [
      {
        label: "Volume d'usage mensuel",
        values: ["Pour essayer", "Usage quotidien", "Sans limite"],
      },
      { label: "Mémoire persistante", values: ["Oui", "Oui", "Oui"] },
      { label: "Lecture d'images", values: ["Oui", "Oui", "Oui"] },
      {
        label: "Historique des conversations",
        values: ["7 jours", "Illimité", "Illimité"],
      },
      { label: "Accès API", values: ["–", "–", "Oui"] },
    ],
    tableNote:
      "Une réponse longue ou une image jointe pèsent plus lourd qu'une question courte. Le pourcentage se remet à zéro le 1er du mois.",
    faqTitle: "Questions fréquentes",
    faq: [
      {
        q: "Que se passe-t-il quand j'atteins 100 % ?",
        a: "L'envoi de nouveaux messages est suspendu jusqu'au renouvellement, le 1er du mois. Rien n'est facturé en plus sans que vous l'ayez demandé, et vos conversations restent accessibles.",
      },
      {
        q: "Mes conversations servent-elles à entraîner un modèle ?",
        a: "Non. Elles servent uniquement à vous répondre, et disparaissent avec votre compte si vous le supprimez.",
      },
      {
        q: "Que retient exactement PinAI de moi ?",
        a: "Des notes courtes sur ce qui reste vrai : votre langue, votre métier, vos préférences de réponse. La liste est consultable dans le panneau « Mémoire », chaque note se corrige ou se supprime, et l'ensemble se coupe d'un interrupteur.",
      },
      {
        q: "Puis-je changer de forfait en cours de mois ?",
        a: "Oui, dans les deux sens. La différence est calculée au prorata sur la période restante.",
      },
    ],
  },
};

const site: DocSpec = {
  key: "site",
  title: "Identité et pied de page",
  description: "Ce qui apparaît sur toutes les pages.",
  fields: [
    { kind: "text", key: "metaTitle", label: "Titre du site (onglet)" },
    {
      kind: "textarea",
      key: "metaDescription",
      label: "Description (référencement)",
      rows: 3,
    },
    { kind: "textarea", key: "footerTagline", label: "Phrase du pied de page", rows: 2 },
    { kind: "text", key: "copyright", label: "Mention de copyright" },
    { kind: "text", key: "version", label: "Numéro de version affiché" },
  ],
  defaults: {
    metaTitle: "PinAI, L'assistant qui se souvient de vous",
    metaDescription:
      "PinAI retient ce que vous lui dites d'une conversation à l'autre : vos préférences, votre métier, vos contraintes. Vous ne réexpliquez pas votre contexte à chaque fois.",
    footerTagline:
      "L'assistant de conversation qui se souvient de vous. Fait en Suisse.",
    copyright: "© 2026 PinAI by PinStudio",
    version: "v2.4.1",
  },
};

const assistants: DocSpec = {
  key: "assistants",
  title: "Page Assistants",
  description: "Le catalogue public. Les noms et les descriptions viennent de l'onglet Assistants ; ce document en règle l'habillage.",
  fields: [
    { kind: "text", key: "eyebrow", label: "Surtitre" },
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 3 },
    { kind: "text", key: "listTitle", label: "Titre de la liste" },
    { kind: "textarea", key: "note", label: "Note sous la liste", rows: 3 },
    { kind: "text", key: "closingTitle", label: "Titre de clôture" },
    { kind: "textarea", key: "closingBody", label: "Texte de clôture", rows: 2 },
    { kind: "text", key: "closingCta", label: "Bouton de clôture" },
  ],
  defaults: {
    eyebrow: "Assistants",
    title: "Un assistant par usage",
    intro:
      "Tous répondent dans la même app et partagent la même mémoire. Ce qui change, c'est la façon de répondre : la longueur, le ton, la quantité de détail. On en choisit un au début d'une conversation.",
    listTitle: "Ceux que vous pouvez choisir",
    note: "Cette liste bouge : un assistant peut être ajouté, renommé ou retiré. Une conversation garde celui avec lequel elle a commencé, même s'il disparaît de la liste entre-temps.",
    closingTitle: "Le choix se fait dans la conversation",
    closingBody:
      "Le sélecteur est sous la zone de saisie, au premier message. Rien à régler ailleurs.",
    closingCta: "Ouvrir l'app",
  },
};

const contact: DocSpec = {
  key: "contact",
  title: "Page Contact",
  description: "Sujets du formulaire, cartes latérales et adresse.",
  fields: [
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 3 },
    { kind: "text", key: "email", label: "Adresse de contact" },
    {
      kind: "list",
      key: "subjects",
      label: "Sujets",
      itemLabel: "sujet",
      fields: [
        { kind: "text", key: "label", label: "Libellé" },
        {
          kind: "textarea",
          key: "ph",
          label: "Texte d'aide dans le champ Message",
          rows: 2,
        },
      ],
    },
    {
      kind: "list",
      key: "cards",
      label: "Cartes latérales",
      itemLabel: "carte",
      fields: [
        { kind: "text", key: "title", label: "Titre" },
        { kind: "textarea", key: "body", label: "Texte", rows: 2 },
        { kind: "text", key: "cta", label: "Lien" },
        { kind: "text", key: "href", label: "Cible du lien" },
      ],
    },
    { kind: "lines", key: "address", label: "Adresse, une ligne par ligne" },
  ],
  defaults: {
    title: "Écrivez-nous",
    intro:
      "Deux personnes lisent cette boîte. Réponse sous un jour ouvré en moyenne, deux au plus fort de la semaine.",
    email: "contact@pinstudio.ch",
    subjects: [
      {
        label: "Aide à l'utilisation",
        ph: "Décrivez ce que vous tentez de faire et ce qui bloque. La date et l'heure de la conversation concernée nous aident beaucoup.",
      },
      {
        label: "Facturation",
        ph: "Numéro de facture ou adresse e-mail du compte concerné.",
      },
      {
        label: "Forfait Studio",
        ph: "Combien de personnes dans l'équipe, et pour quel usage ?",
      },
      { label: "Presse", ph: "Votre média, votre sujet et votre échéance." },
    ],
    cards: [
      {
        title: "Un incident en cours ?",
        body: "L'état des services est publié en temps réel, incidents passés compris.",
        cta: "Voir la page de statut →",
        href: "/statut",
      },
      {
        title: "Question fréquente",
        body: "Quota, résiliation, confidentialité : la réponse est peut-être déjà en ligne.",
        cta: "Lire la FAQ →",
        href: "/tarifs",
      },
      {
        title: "Équipes et écoles",
        body: "Tarif réduit pour les associations et les établissements scolaires, sur demande.",
        cta: "Voir le forfait Studio →",
        href: "/tarifs",
      },
    ],
    address: [
      "PinAI by PinStudio",
      "Route de la Crête Blanche 28A",
      "3977 Granges",
      "Suisse",
    ],
  },
};

const changelog: DocSpec = {
  key: "changelog",
  title: "Mises à jour",
  description: "Les livraisons publiées sur la page Changelog.",
  fields: [
    { kind: "text", key: "title", label: "Titre de la page" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 2 },
    {
      kind: "list",
      key: "releases",
      label: "Livraisons",
      itemLabel: "livraison",
      fields: [
        { kind: "text", key: "version", label: "Version" },
        { kind: "text", key: "date", label: "Date" },
        { kind: "text", key: "title", label: "Titre" },
        { kind: "textarea", key: "intro", label: "Chapô", rows: 3 },
        { kind: "text", key: "media", label: "Légende de l'illustration" },
        {
          kind: "lines",
          key: "items",
          label: "Changements",
          hint: "Une ligne par changement, au format « NOUVEAU : texte ». Étiquettes acceptées : NOUVEAU, AMÉLIORÉ, CORRIGÉ.",
        },
      ],
    },
  ],
  defaults: {
    title: "Ce qui a changé",
    intro:
      "Une livraison toutes les deux semaines environ. Les corrections mineures ne sont pas listées.",
    releases: [
      {
        version: "v2.4.1",
        date: "26 août 2026",
        title: "Quota en pourcentage",
        intro:
          "Le compteur de messages a été remplacé par un pourcentage d'usage mensuel, plus lisible d'un coup d'œil dans la barre latérale.",
        media: "aperçu, barre de quota dans la sidebar",
        items: [
          "AMÉLIORÉ : Le quota s'affiche désormais en % et non plus en nombre de messages.",
          "AMÉLIORÉ : Alerte à 80 % et à 95 %, désactivable dans les paramètres.",
          "CORRIGÉ : Le quota ne se remettait pas à zéro pour les abonnements annuels souscrits un 31.",
        ],
      },
      {
        version: "v2.4.0",
        date: "12 août 2026",
        title: "Une réponse qui s'écrit sous vos yeux",
        intro:
          "La réponse ne tombe plus d'un bloc à la fin : elle s'écrit mot après mot. On voit tout de suite si elle part dans la bonne direction.",
        media: "aperçu : une réponse en cours d'écriture",
        items: [
          "NOUVEAU : le choix de l'assistant se fait dans la zone de saisie.",
          "AMÉLIORÉ : la réponse peut être interrompue en cours d'écriture.",
        ],
      },
      {
        version: "v2.3.2",
        date: "29 juillet 2026",
        title: "Blocs de code",
        intro:
          "Les réponses techniques sont désormais formatées avec coloration syntaxique, et chaque bloc se copie en un clic.",
        media: "",
        items: [
          "NOUVEAU : Bouton « Copier » sur chaque bloc de code.",
          "AMÉLIORÉ : Coloration syntaxique pour JavaScript, Python, JSON et SQL.",
          "CORRIGÉ : Le bouton copier renvoyait parfois le bloc précédent.",
        ],
      },
      {
        version: "v2.3.0",
        date: "8 juillet 2026",
        title: "Images dans le fil",
        intro:
          "Vous pouvez joindre jusqu'à quatre images à un message, et PinAI les lit pour en parler avec vous.",
        media: "",
        items: [
          "NOUVEAU : Upload d'images par glisser-déposer ou par le bouton dédié.",
          "AMÉLIORÉ : Les images s'affichent en pleine largeur dans le fil.",
          "CORRIGÉ : Les fichiers HEIC étaient refusés sans message d'erreur.",
        ],
      },
    ],
  },
};

const legal: DocSpec = {
  key: "legal",
  title: "Documents légaux",
  description:
    "Confidentialité, conditions, mentions légales et sous-traitants.",
  fields: [
    {
      kind: "list",
      key: "docs",
      label: "Documents",
      itemLabel: "document",
      fields: [
        { kind: "text", key: "key", label: "Identifiant (dans l'URL)" },
        { kind: "text", key: "label", label: "Libellé de l'onglet" },
        { kind: "text", key: "title", label: "Titre" },
        { kind: "text", key: "updated", label: "Dernière mise à jour" },
        {
          kind: "list",
          key: "sections",
          label: "Sections",
          itemLabel: "section",
          fields: [
            { kind: "text", key: "h", label: "Titre de section" },
            { kind: "lines", key: "paras", label: "Paragraphes, un par ligne" },
            { kind: "lines", key: "list", label: "Puces, une par ligne" },
          ],
        },
      ],
    },
  ],
  defaults: {
    docs: Object.entries(LEGAL_DEFAULTS).map(([key, doc]) => ({
      key,
      label: doc.label,
      title: doc.title,
      updated: doc.updated,
      sections: doc.sections.map((s) => ({
        h: s.h,
        paras: s.paras,
        list: s.list ?? [],
      })),
    })),
  },
};

const model: DocSpec = {
  key: "model",
  title: "Modèle et prompts",
  description:
    "Ce qui pilote les réponses. Modifier ces textes change le comportement de PinAI immédiatement, sans redéploiement.",
  fields: [
    {
      kind: "text",
      key: "chatModel",
      label: "Modèle de conversation",
      hint: "Identifiant OpenRouter. Vide = valeur de OPENROUTER_MODEL.",
    },
    {
      kind: "text",
      key: "utilityModel",
      label: "Modèle des tâches internes",
      hint: "Extraction de mémoire et titrage. Vide = même modèle que la conversation.",
    },
    {
      kind: "text",
      key: "temperature",
      label: "Température",
      hint: "Entre 0 et 2. Vide = 0,7.",
    },
    {
      kind: "textarea",
      key: "identity",
      label: "Prompt système, identité et comportement",
      rows: 18,
    },
    {
      kind: "textarea",
      key: "memoryInstructions",
      label: "Prompt système, consignes d'usage de la mémoire",
      rows: 10,
    },
  ],
  defaults: {
    chatModel: "",
    utilityModel: "",
    temperature: "",
    identity: IDENTITY_PROMPT,
    memoryInstructions: MEMORY_INSTRUCTIONS,
  },
};

export const DOCUMENTS: DocSpec[] = [
  landing,
  produit,
  tarifs,
  assistants,
  contact,
  changelog,
  legal,
  site,
  model,
];

export function docSpec(key: string) {
  return DOCUMENTS.find((d) => d.key === key);
}
