import type { DocSpec } from "@/lib/cms/types";
import { EFFORTS, LIBELLES_EFFORT } from "@/lib/effort";
import { DOCS as LEGAL_DEFAULTS } from "@/lib/legal";
import {
  IDENTITY_PROMPT,
  MEMORY_IMPORT_INVITE,
  MEMORY_IMPORT_PROMPT,
  MEMORY_INSTRUCTIONS,
} from "@/lib/prompt";
import {
  EMAIL_CONNEXION,
  EMAIL_ETUDIANT_NON,
  EMAIL_ETUDIANT_OUI,
  EMAIL_MOT_DE_PASSE,
  EMAIL_PIED,
  EMAIL_VERIFICATION,
} from "@/lib/modeles-email";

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
    {
      kind: "lines",
      key: "memoryNotes",
      label: "Notes montrées dans le panneau Mémoire, une par ligne",
      hint: "Ce que l'accueil donne en exemple de ce que PinAI retient.",
    },
    { kind: "text", key: "memoryFoot", label: "Phrase sous le panneau" },
    { kind: "text", key: "closingTitle", label: "Titre de clôture" },
    {
      kind: "textarea",
      key: "closingBody",
      label: "Texte de clôture",
      rows: 3,
    },
    { kind: "text", key: "closingCta", label: "Bouton de clôture" },
  ],
  defaults: {
    badge: "Votre espace de travail avec l'IA",
    title: "Une IA qui comprend votre travail, pas seulement votre dernier message.",
    subtitle:
      "Écrivez, cherchez, analysez des documents et revenez au cœur du sujet : PinAI garde le contexte que vous décidez de lui confier.",
    ctaPrimary: "Commencer gratuitement",
    ctaSecondary: "Découvrir le produit",
    note: "Sans carte bancaire. Vous gardez le contrôle sur votre mémoire.",
    captionLabel: "Une conversation dans PinAI",
    featuresTitle: "Pensé pour suivre vos idées",
    features: [
      {
        n: "01",
        title: "Un espace clair pour penser",
        body: "Une conversation qui reste lisible, des réponses qui arrivent en direct et des outils disponibles seulement quand vous en avez besoin.",
      },
      {
        n: "02",
        title: "Une mémoire que vous pilotez",
        body: "PinAI peut retenir ce qui rend les échanges plus utiles. Chaque note reste visible, modifiable, supprimable — et la mémoire se désactive en un geste.",
      },
      {
        n: "03",
        title: "Le bon niveau de détail",
        body: "Choisissez un assistant et le niveau d'effort pour privilégier la rapidité ou une réponse plus approfondie, sans quitter votre fil.",
      },
    ],
    featuresLink: "Le produit en détail →",
    memoryNotes: [
      "Elle préfère des réponses concises et structurées.",
      "Elle travaille quotidiennement avec TypeScript.",
      "Elle prépare une présentation importante cette semaine.",
      "Elle souhaite que les sources soient citées pour les recherches.",
    ],
    memoryFoot: "Rien ne se décide dans votre dos.",
    closingTitle: "L'IA est plus utile quand elle vous connaît.",
    closingBody: "Ouvrez une conversation, donnez-lui un vrai sujet et ajustez votre mémoire selon vos règles.",
    closingCta: "Ouvrir PinAI",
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
    title: "Ce que Rabbit sait faire",
    intro:
      "La plupart des assistants oublient tout entre deux visites. Rabbit garde ce qui compte et s'en sert tout seul. Voici ce que ça change au quotidien.",
    blocks: [
      {
        n: "01",
        title: "Une mémoire que vous ouvrez quand vous voulez",
        body: "Rabbit note ce qui ne changera pas demain : votre langue, votre métier, vos outils, tout ce que vous ne voulez plus réexpliquer. Rien ne se décide dans votre dos.",
        items: [
          "Le panneau « Mémoire » liste tout ce qu'il a retenu",
          "Chaque note se corrige ou se supprime",
          "Un interrupteur coupe tout, enregistrement compris",
        ],
        media: "aperçu, le panneau Mémoire",
      },
      {
        n: "02",
        title: "La réponse s'écrit devant vous",
        body: "Elle ne tombe pas d'un bloc à la fin : elle arrive mot après mot. Vous voyez tout de suite si elle part dans la bonne direction, et vous pouvez couper sans attendre.",
        items: [
          "Lisible dès le premier mot",
          "Interruptible en cours d'écriture",
          "L'assistant se choisit au premier message",
        ],
        media: "aperçu : une réponse en cours d'écriture",
      },
      {
        n: "03",
        title: "Images et documents",
        body: "Que ce soit une capture d'écran, une photo ou un fichier Word, Rabbit le lit et en parle avec vous. Sur les questions techniques, le code arrive en blocs prêts à copier.",
        items: [
          "Deux images par message",
          "PDF, Word, texte, Markdown, CSV",
          "Coloration du code et copie en un clic",
        ],
        media: "aperçu, une image commentée dans le fil",
      },
    ],
    stepsTitle: "Comment on commence",
    stepsIntro: "Trois étapes, et la dernière se joue la semaine suivante.",
    steps: [
      {
        n: "01",
        title: "Créez un compte",
        body: "Une adresse et un mot de passe suffisent. Le forfait se choisit ensuite, et se change quand vous voulez.",
      },
      {
        n: "02",
        title: "Posez votre question",
        body: "En langage courant. Joignez une image quand elle explique mieux que vous.",
      },
      {
        n: "03",
        title: "Revenez",
        body: "C'est là que ça se voit. Rabbit sait déjà à qui il parle, vous entrez directement dans le sujet.",
      },
    ],
    closingTitle: "Le plus simple est d'essayer",
    closingPrimary: "Créer un compte",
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
    {
      kind: "textarea",
      key: "tableNote",
      label: "Note sous le tableau",
      rows: 3,
    },
    {
      kind: "switch",
      key: "etudiantActif",
      label: "Proposer le tarif étudiant",
      hint: "Coupé, l'encadré disparaît de la page et la remise n'est plus applicable, même par quelqu'un qui connaîtrait l'adresse. Les forfaits concernés se cochent un par un dans Forfaits.",
    },
    {
      kind: "text",
      key: "etudiantRemise",
      label: "Remise étudiante, en pourcentage",
      hint: "Un nombre entre 1 et 90. Elle s'applique au tarif mensuel des forfaits ouverts au tarif étudiant, pour douze mois, et ne se cumule pas avec la réduction annuelle.",
    },
    { kind: "text", key: "etudiantTitre", label: "Encadré étudiant · titre" },
    {
      kind: "textarea",
      key: "etudiantTexte",
      label: "Encadré étudiant · texte",
      rows: 3,
      hint: "{remise} est remplacé par le pourcentage. Inutile d'y répéter les conditions : la page écrit d'elle-même les forfaits concernés, la périodicité et la durée sous ce texte.",
    },
    {
      kind: "text",
      key: "etudiantBouton",
      label: "Encadré étudiant · libellé du bouton de demande",
      hint: "Une fois la remise accordée, le bouton devient « Tarif étudiant ».",
    },
    {
      kind: "text",
      key: "etudiantNote",
      label: "Encadré étudiant · mention sous le bouton",
      hint: "Ce qu'on attend d'une demande. Elle part en attente, et se tranche dans l'onglet Étudiants.",
    },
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
      "Un pourcentage d'usage s'affiche en permanence dans l'app, et repart à zéro chaque semaine, le jour où vous avez ouvert votre compte. La mémoire et la lecture d'images sont comprises dans tous les forfaits : ce qui change de l'un à l'autre, c'est le volume.",
    tableTitle: "Ce que couvre chaque forfait",
    tableHead: ["", "Découverte", "Pro", "Max", "Ultra"],
    tableRows: [
      {
        label: "Volume d'usage hebdomadaire",
        values: [
          "Pour essayer",
          "10 fois Découverte",
          "2,5 fois Pro",
          "3 fois Max",
        ],
      },
      {
        label: "Mémoire persistante",
        values: ["Oui", "Oui", "Oui", "Oui"],
      },
      { label: "Lecture d'images", values: ["Oui", "Oui", "Oui", "Oui"] },
      {
        label: "Documents joints (PDF, Word)",
        values: ["Oui", "Oui", "Oui", "Oui"],
      },
      {
        label: "Export de vos données",
        values: ["Oui", "Oui", "Oui", "Oui"],
      },
    ],
    tableNote:
      "Une réponse plus longue ou une pièce jointe pèse plus qu'un simple message, et consomme donc le quota plus vite.",
    etudiantActif: true,
    etudiantRemise: "30",
    etudiantTitre: "Vous étudiez ?",
    etudiantTexte:
      "Les étudiantes et les étudiants paient {remise} % de moins, sur présentation d'une carte en cours de validité.",
    etudiantBouton: "Demander le tarif étudiant",
    etudiantNote:
      "Votre demande est examinée à la main : indiquez votre école, et tout ce qui permet de vérifier. Vous recevrez un e-mail dès qu'elle est tranchée.",
    faqTitle: "Questions fréquentes",
    faq: [
      {
        q: "Que se passe-t-il quand j'arrive à 100 % ?",
        a: "L'envoi s'arrête jusqu'au renouvellement. Rien n'est facturé en plus sans que vous l'ayez demandé, et vos conversations restent lisibles.",
      },
      {
        q: "Pourquoi un pourcentage plutôt qu'un nombre de messages ?",
        a: "Parce qu'un message n'est pas une unité fiable : une question rapide et la réécriture complète d'un site ne peuvent pas coûter la même chose.",
      },
      {
        q: "Mes conversations servent-elles à entraîner une intelligence artificielle ?",
        a: "Non, jamais. Elles servent uniquement à vous répondre, et disparaissent avec votre compte si vous le supprimez. La confidentialité passe avant.",
      },
      {
        q: "Que retient-il exactement de moi ?",
        a: "Ouvrez le panneau « Mémoire » : vous y voyez tout ce qu'il a retenu, en toutes lettres. Chaque note se corrige ou se supprime, et un interrupteur coupe l'ensemble.",
      },
      {
        q: "Où sont mes données ?",
        a: "Sur nos serveurs, en Valais. Vos messages partent en revanche chez le prestataire qui rédige les réponses, sans votre nom ni votre adresse e-mail.",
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
    {
      kind: "textarea",
      key: "footerTagline",
      label: "Phrase du pied de page",
      rows: 2,
    },
    { kind: "text", key: "copyright", label: "Mention de copyright" },
  ],
  defaults: {
    metaTitle: "PinAI",
    metaDescription:
      "Votre métier, vos outils, votre façon de travailler : expliqués une fois, retenus ensuite. PinAI est édité par PinStudio, association valaisanne.",
    footerTagline:
      "L'assistant de conversation qui ne repart pas de zéro. Fait en Valais, hébergé chez nous.",
    copyright: "© 2026 PinAI by PinStudio",
  },
};

/**
 * Documentation publique, volontairement structurée en sections courtes.
 * L'éditeur de contenu sait déjà gérer les listes, le texte riche léger et
 * les images téléversées : on garde donc le même CMS que le reste du site.
 */
const documentation: DocSpec = {
  key: "documentation",
  title: "Documentation",
  description:
    "Le guide public : introduction, sections, images et date de dernière mise à jour.",
  fields: [
    { kind: "text", key: "eyebrow", label: "Surtitre" },
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 4 },
    {
      kind: "list",
      key: "sections",
      label: "Sections du guide",
      itemLabel: "section",
      fields: [
        { kind: "text", key: "eyebrow", label: "Étiquette" },
        { kind: "text", key: "title", label: "Titre" },
        {
          kind: "textarea",
          key: "body",
          label: "Texte",
          rows: 5,
          hint: "Les retours à la ligne créent des paragraphes.",
        },
        { kind: "image", key: "image", label: "Image (facultative)" },
        {
          kind: "choix",
          key: "imageSize",
          label: "Taille de l'image",
          options: [
            { valeur: "normal", label: "Normale" },
            { valeur: "wide", label: "Large" },
            { valeur: "compact", label: "Compacte" },
          ],
          hint: "Redimensionne l'affichage sans modifier le fichier original.",
        },
        { kind: "text", key: "imageAlt", label: "Description de l'image" },
      ],
    },
    { kind: "text", key: "closingTitle", label: "Titre de clôture" },
    { kind: "textarea", key: "closingBody", label: "Texte de clôture", rows: 3 },
    { kind: "text", key: "closingCta", label: "Bouton de clôture" },
  ],
  defaults: {
    eyebrow: "Documentation",
    title: "Bien démarrer avec PinAI",
    intro:
      "PinAI est un espace de travail avec une IA qui comprend votre contexte au fil du temps. Ce guide explique les gestes essentiels, sans jargon.",
    sections: [
      {
        eyebrow: "01 · Conversation",
        title: "Commencez simplement",
        body:
          "Ouvrez une nouvelle conversation et posez votre question comme vous la formuleriez à une personne. PinAI répond au fur et à mesure, afin que vous puissiez suivre, préciser ou arrêter la réponse.\n\nVous pouvez joindre une image ou un document lorsque le contexte se lit mieux qu'il ne se raconte.",
        image: "",
        imageSize: "normal",
        imageAlt: "",
      },
      {
        eyebrow: "02 · Mémoire",
        title: "Votre contexte, sans tout répéter",
        body:
          "Lorsque la mémoire est active, PinAI retient les informations utiles qui reviennent : vos préférences, vos outils ou la façon dont vous aimez travailler. Vous gardez la main : chaque note est visible, modifiable ou supprimable depuis l'application.\n\nCoupez la mémoire à tout moment depuis les réglages si vous préférez une conversation sans continuité.",
        image: "",
        imageSize: "normal",
        imageAlt: "",
      },
      {
        eyebrow: "03 · Assistants",
        title: "Choisissez la façon de répondre",
        body:
          "Le sélecteur sous la zone de saisie permet de choisir l'assistant adapté à votre besoin. Le réglage d'effort permet ensuite de privilégier une réponse rapide ou plus approfondie, message par message.\n\nVotre conversation et votre mémoire restent les mêmes : seul le style de réponse change.",
        image: "",
        imageSize: "normal",
        imageAlt: "",
      },
    ],
    closingTitle: "Prêt à commencer ?",
    closingBody: "La meilleure façon de découvrir PinAI est de lui confier votre première question.",
    closingCta: "Ouvrir l'application",
  },
};

const assistants: DocSpec = {
  key: "assistants",
  title: "Page Assistants",
  description:
    "Le catalogue public. Les noms et les descriptions viennent de l'onglet Assistants ; ce document en règle l'habillage.",
  fields: [
    { kind: "text", key: "eyebrow", label: "Surtitre" },
    { kind: "text", key: "title", label: "Titre" },
    { kind: "textarea", key: "intro", label: "Introduction", rows: 3 },
    { kind: "text", key: "listTitle", label: "Titre de la liste" },
    { kind: "textarea", key: "note", label: "Note sous la liste", rows: 3 },
    { kind: "text", key: "closingTitle", label: "Titre de clôture" },
    {
      kind: "textarea",
      key: "closingBody",
      label: "Texte de clôture",
      rows: 2,
    },
    { kind: "text", key: "closingCta", label: "Bouton de clôture" },
  ],
  defaults: {
    eyebrow: "Assistants",
    title: "Un assistant par usage",
    intro:
      "Tous répondent dans la même app et partagent la même mémoire. Ce qui change, c'est la façon de répondre : la longueur, le ton, la quantité de détail. Vous en choisissez un au début d'une conversation.",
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
    title: "Nous écrire",
    intro:
      "Une question, une panne, une idée : écrivez à contact@pinstudio.ch. PinStudio est une petite association, la réponse vient d'une personne.",
    email: "contact@pinstudio.ch",
    subjects: [
      {
        label: "Une question sur le service",
        ph: "Dites-nous ce que vous cherchez à faire, on vous répond.",
      },
      {
        label: "Quelque chose ne marche pas",
        ph: "Décrivez ce qui bloque. La date et l'heure de la conversation concernée nous aident beaucoup.",
      },
      {
        label: "Facturation",
        ph: "Numéro de facture ou adresse e-mail du compte concerné.",
      },
      {
        label: "Associations et écoles",
        ph: "Deux mots sur votre structure et sur l'usage que vous en feriez.",
      },
    ],
    cards: [
      {
        title: "Une panne en cours ?",
        body: "La page de statut dit ce qui fonctionne et ce qui ne fonctionne pas, incidents compris. Regardez-y avant d'écrire, ça ira plus vite.",
        cta: "Voir le statut →",
        href: "/statut",
      },
      {
        title: "Associations et écoles",
        body: "Tarif réduit sur demande. Écrivez-nous en disant deux mots de votre structure.",
        cta: "Voir les tarifs →",
        href: "/tarifs",
      },
      {
        title: "Vos données",
        body: "Consultation, correction, suppression : la politique de confidentialité explique quoi demander et à qui.",
        cta: "Lire la politique →",
        href: "/legal",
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
      ajoutEnTete: true,
      fields: [
        { kind: "text", key: "version", label: "Version" },
        { kind: "text", key: "date", label: "Date" },
        { kind: "text", key: "title", label: "Titre" },
        { kind: "textarea", key: "intro", label: "Chapô", rows: 3 },
        { kind: "image", key: "image", label: "Illustration" },
        {
          kind: "text",
          key: "media",
          label: "Légende de l'illustration",
          hint: "Décrit l'image pour qui ne la voit pas.",
        },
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
        version: "v0.1",
        date: "2 septembre 2026",
        title: "Première mise en service",
        intro:
          "La première version en ligne. Conversation, mémoire, pièces jointes, comptes et forfaits : de quoi s'en servir tous les jours, en sachant que tout n'est pas encore rodé.",
        image: "",
        media: "aperçu : l'écran de conversation",
        items: [
          "NOUVEAU : conversation avec mémoire d'une fois sur l'autre, consultable et modifiable.",
          "NOUVEAU : lecture d'images et de documents joints, PDF et Word compris.",
          "NOUVEAU : plusieurs assistants au choix, changeables en cours de conversation.",
          "NOUVEAU : comptes, forfaits et quota exprimé en pourcentage d'usage.",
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
      hint: "Avec OpenRouter : identifiant de modèle, vide = OPENROUTER_MODEL. Avec SaladCloud : le modèle doit correspondre à SALAD_MODEL.",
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
      kind: "choix",
      key: "effort",
      label: "Effort de réflexion",
      options: EFFORTS.map((e) => ({ valeur: e, label: LIBELLES_EFFORT[e] })),
      hint: "Le modèle écrit un brouillon avant de répondre : il se facture, et personne ne le lit. Baisser l'effort rend les réponses plus rapides et moins chères. Un assistant peut imposer le sien.",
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
    {
      kind: "textarea",
      key: "importInvite",
      label: "Import de mémoire, texte à coller dans l'autre assistant",
      hint: "Ce que l'utilisateur copie depuis ses paramètres. Il est lu par un autre modèle, pas par PinAI.",
      rows: 10,
    },
    {
      kind: "textarea",
      key: "importPrompt",
      label: "Import de mémoire, consignes de tri",
      hint: "Ce qui transforme le texte collé en notes. Doit demander du JSON.",
      rows: 12,
    },
  ],
  defaults: {
    chatModel: "",
    utilityModel: "",
    temperature: "",
    effort: "auto",
    identity: IDENTITY_PROMPT,
    memoryInstructions: MEMORY_INSTRUCTIONS,
    importInvite: MEMORY_IMPORT_INVITE,
    importPrompt: MEMORY_IMPORT_PROMPT,
  },
};

const emails: DocSpec = {
  key: "emails",
  title: "E-mails",
  description:
    "Ce que reçoivent les comptes. Les mentions entre accolades sont remplacées à l'envoi ; une phrase laissée vide reprend le texte livré.",
  fields: [
    {
      kind: "text",
      key: "pied",
      label: "Pied de page, sous le cadre",
      hint: "Commun aux trois e-mails.",
    },

    {
      kind: "text",
      key: "verifSujet",
      label: "Confirmation d'adresse · objet",
    },
    {
      kind: "text",
      key: "verifTitre",
      label: "Confirmation d'adresse · titre dans le message",
    },
    {
      kind: "lines",
      key: "verifCorps",
      label: "Confirmation d'adresse · texte, un paragraphe par ligne",
    },
    { kind: "text", key: "verifBouton", label: "Confirmation d'adresse · bouton" },

    {
      kind: "text",
      key: "motdepasseSujet",
      label: "Mot de passe oublié · objet",
    },
    {
      kind: "text",
      key: "motdepasseTitre",
      label: "Mot de passe oublié · titre dans le message",
    },
    {
      kind: "lines",
      key: "motdepasseCorps",
      label: "Mot de passe oublié · texte, un paragraphe par ligne",
    },
    { kind: "text", key: "motdepasseBouton", label: "Mot de passe oublié · bouton" },

    {
      kind: "text",
      key: "connexionSujet",
      label: "Nouvelle connexion · objet",
    },
    {
      kind: "text",
      key: "connexionTitre",
      label: "Nouvelle connexion · titre dans le message",
    },
    {
      kind: "lines",
      key: "connexionCorps",
      label: "Nouvelle connexion · texte, un paragraphe par ligne",
      hint: "{appareil}, {date} et {adresse} sont remplacés à l'envoi. Une mention sans valeur disparaît avec sa ponctuation.",
    },
    { kind: "text", key: "connexionBouton", label: "Nouvelle connexion · bouton" },

    {
      kind: "text",
      key: "etudiantOuiSujet",
      label: "Tarif étudiant accordé · objet",
    },
    {
      kind: "text",
      key: "etudiantOuiTitre",
      label: "Tarif étudiant accordé · titre dans le message",
    },
    {
      kind: "lines",
      key: "etudiantOuiCorps",
      label: "Tarif étudiant accordé · texte, un paragraphe par ligne",
      hint: "{fin} est remplacé par la date d'échéance du droit, douze mois après la décision.",
    },
    { kind: "text", key: "etudiantOuiBouton", label: "Tarif étudiant accordé · bouton" },

    {
      kind: "text",
      key: "etudiantNonSujet",
      label: "Tarif étudiant refusé · objet",
    },
    {
      kind: "text",
      key: "etudiantNonTitre",
      label: "Tarif étudiant refusé · titre dans le message",
    },
    {
      kind: "lines",
      key: "etudiantNonCorps",
      label: "Tarif étudiant refusé · texte, un paragraphe par ligne",
      hint: "{motif} est remplacé par la raison saisie dans la console. Sans motif, la mention disparaît.",
    },
    { kind: "text", key: "etudiantNonBouton", label: "Tarif étudiant refusé · bouton" },
  ],
  defaults: {
    pied: EMAIL_PIED,
    verifSujet: EMAIL_VERIFICATION.sujet,
    verifTitre: EMAIL_VERIFICATION.titre,
    verifCorps: EMAIL_VERIFICATION.corps,
    verifBouton: EMAIL_VERIFICATION.bouton,
    motdepasseSujet: EMAIL_MOT_DE_PASSE.sujet,
    motdepasseTitre: EMAIL_MOT_DE_PASSE.titre,
    motdepasseCorps: EMAIL_MOT_DE_PASSE.corps,
    motdepasseBouton: EMAIL_MOT_DE_PASSE.bouton,
    connexionSujet: EMAIL_CONNEXION.sujet,
    connexionTitre: EMAIL_CONNEXION.titre,
    connexionCorps: EMAIL_CONNEXION.corps,
    connexionBouton: EMAIL_CONNEXION.bouton,
    etudiantOuiSujet: EMAIL_ETUDIANT_OUI.sujet,
    etudiantOuiTitre: EMAIL_ETUDIANT_OUI.titre,
    etudiantOuiCorps: EMAIL_ETUDIANT_OUI.corps,
    etudiantOuiBouton: EMAIL_ETUDIANT_OUI.bouton,
    etudiantNonSujet: EMAIL_ETUDIANT_NON.sujet,
    etudiantNonTitre: EMAIL_ETUDIANT_NON.titre,
    etudiantNonCorps: EMAIL_ETUDIANT_NON.corps,
    etudiantNonBouton: EMAIL_ETUDIANT_NON.bouton,
  },
};

export const DOCUMENTS: DocSpec[] = [
  landing,
  documentation,
  produit,
  tarifs,
  assistants,
  contact,
  changelog,
  legal,
  site,
  model,
  emails,
];

export function docSpec(key: string) {
  return DOCUMENTS.find((d) => d.key === key);
}
