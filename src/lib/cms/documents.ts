import type { DocSpec } from "@/lib/cms/types";
import { champEditable, estEditable } from "@/lib/cms/edition-rules";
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
  description:
    "Le héros et son champ de saisie, l'aperçu, les arguments, la mémoire, les questions fréquentes et l'appel final.",
  fields: [
    { kind: "text", key: "badge", label: "Étiquette au-dessus du titre" },
    { kind: "text", key: "title", label: "Titre" },
    {
      kind: "textarea",
      key: "subtitle",
      label: "Sous-titre",
      rows: 3,
      hint: "Écrivez {mot} à l'endroit où les mots ci-dessous défilent. Sans {mot}, le sous-titre s'affiche tel quel.",
    },
    { kind: "lines", key: "rotatingWords", label: "Mots qui défilent dans le sous-titre, un par ligne" },
    {
      kind: "lines",
      key: "promptExamples",
      label: "Exemples tapés dans le champ de saisie, un par ligne",
      hint: "Le premier sert aussi de texte fixe quand les animations sont coupées.",
    },
    { kind: "lines", key: "suggestions", label: "Suggestions sous le champ, une par ligne" },
    { kind: "text", key: "note", label: "Mention dans le champ de saisie" },
    { kind: "text", key: "previewEyebrow", label: "Surtitre de l'aperçu" },
    { kind: "text", key: "captionLabel", label: "Légende de la capture" },
    { kind: "text", key: "previewTitle", label: "Titre de l'aperçu" },
    { kind: "text", key: "featuresEyebrow", label: "Surtitre des arguments" },
    { kind: "text", key: "featuresTitle", label: "Titre des arguments" },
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
    { kind: "text", key: "featuresLink", label: "Lien vers la page Produit" },
    { kind: "text", key: "memoryEyebrow", label: "Surtitre de la mémoire" },
    { kind: "text", key: "memoryTitle", label: "Titre de la mémoire" },
    {
      kind: "lines",
      key: "memoryNotes",
      label: "Notes montrées en exemple, une par ligne",
      hint: "Ce que l'accueil donne en exemple de ce que PinAI retient.",
    },
    { kind: "text", key: "memoryFoot", label: "Phrase sous les notes" },
    { kind: "text", key: "faqTitle", label: "Titre des questions fréquentes" },
    {
      kind: "list",
      key: "faq",
      label: "Questions fréquentes",
      itemLabel: "question",
      fields: [
        { kind: "text", key: "q", label: "Question" },
        { kind: "textarea", key: "a", label: "Réponse", rows: 4 },
      ],
    },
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
    badge: "Lancement",
    title: "Rabbit 1, le modèle qui se *souvient* de vous",
    subtitle:
      "Vos habitudes, vos projets, votre façon d'écrire : Rabbit 1 les note au fil des conversations. Vous préparez {mot} sans tout réexpliquer.",
    rotatingWords: [
      "un e-mail délicat",
      "le résumé d'une séance",
      "une lettre de motivation",
      "le plan d'une présentation",
    ],
    promptExamples: [
      "Demandez quelque chose à PinAI…",
      "Résume ce PDF de 40 pages en une page",
      "Rédige une réponse polie à ce client mécontent",
      "Explique-moi cette facture d'électricité",
    ],
    suggestions: [
      "Rédiger un e-mail",
      "Résumer un document",
      "Préparer une présentation",
      "Corriger un texte",
      "Expliquer un concept",
    ],
    note: "Gratuit et sans carte bancaire.",
    previewEyebrow: "Aperçu",
    captionLabel: "Capture : une conversation avec Rabbit 1.",
    previewTitle: "Une conversation avec Rabbit 1",
    featuresEyebrow: "Fonctionnalités",
    featuresTitle: "Pourquoi PinAI ?",
    features: [
      {
        n: "01",
        title: "Un modèle qui suit votre sujet",
        body: "Du code Rust à une histoire pour enfants, Rabbit 1 change de registre sans qu'on le lui demande.",
      },
      {
        n: "02",
        title: "Données confidentielles",
        body: "Vos messages partent chez notre prestataire sans votre nom ni votre adresse e-mail, et vos conversations ne servent pas à entraîner Rabbit ni ses futurs modèles.",
      },
      {
        n: "03",
        title: "Il lit ce que vous lui montrez",
        body: "Capture d'écran, rapport comptable, fichier Word : joignez-le et posez votre question dessus.",
      },
    ],
    featuresLink: "Le produit en détail →",
    memoryEyebrow: "Mémoire",
    memoryTitle: "Ce que PinAI retient, vous le lisez.",
    memoryNotes: [
      "Elle préfère des réponses concises et structurées.",
      "Elle travaille quotidiennement avec TypeScript.",
      "Elle prépare une présentation importante cette semaine.",
      "Elle souhaite que les sources soient citées pour les recherches.",
    ],
    memoryFoot: "Rien ne se décide dans votre dos.",
    faqTitle: "Questions fréquentes",
    // Chaque réponse décrit ce que fait le code, pas ce qu'on aimerait qu'il
    // fasse : la mémoire est jointe en entier (`memoriesForPrompt`), seule la
    // base de connaissances d'équipe passe par une recherche
    // (`retrieveTeamKnowledge`), et les lieux de traitement suivent
    // `src/lib/legal.ts`. Corriger l'un, c'est corriger l'autre.
    faq: [
      {
        q: "Où sont conservées mes données ?",
        a: "Votre compte, vos conversations et votre mémoire sont conservés sur les serveurs de l'association PinStudio, dans ses locaux à Granges, en Valais. Pour rédiger une réponse, vos messages sont transmis au prestataire qui fait tourner le modèle ; ce traitement peut avoir lieu hors de Suisse. Votre nom et votre adresse e-mail ne lui sont jamais transmis.",
      },
      {
        q: "Mes conversations servent-elles à entraîner une IA ?",
        a: "Non. Ni la nôtre, ni celle d'un tiers.",
      },
      {
        q: "Comment PinAI se souvient-il de moi ?",
        a: "Par sa mémoire : de courtes notes que vous pouvez lire, corriger, supprimer ou désactiver, depuis le panneau Mémoire ou vos paramètres. Quand elle est active, toutes vos notes sont jointes à chaque message, avec les consignes de l'assistant. Il n'y a ni tri ni sélection cachée : ce que vous lisez dans le panneau est exactement ce que l'assistant reçoit.",
      },
      {
        q: "Et les documents de mon équipe ?",
        a: "Dans un espace Teams, PinAI fait de la génération augmentée par récupération (RAG) : à chaque question, une recherche dans les documents partagés par l'équipe retient les cinq passages les plus pertinents et les joint au message. Un document que vous joignez vous-même à un message est, lui, transmis en entier, jusqu'à 60 000 caractères.",
      },
      {
        q: "Combien coûte PinAI ?",
        a: "Le forfait Découverte est gratuit et ne demande pas de carte bancaire. Les forfaits payants augmentent votre budget d'utilisation ; le détail est sur la page Tarifs.",
      },
      {
        q: "Dans quelles langues puis-je l'utiliser ?",
        a: "L'interface est en français. L'assistant répond en français, ou dans la langue dans laquelle vous lui écrivez.",
      },
    ],
    closingTitle: "Essayez, c'est gratuit",
    closingBody: "Posez une première question. La suivante, il s'en souviendra.",
    closingCta: "Créer un compte",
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
    intro: "La plupart des assistants oublient tout entre deux visites. Rabbit garde ce qui compte et s'en sert tout seul. Voici ce que ça change au quotidien.",
    blocks: [
      {
        n: "01",
        body: "Rabbit note ce qui ne changera pas demain : votre langue, votre métier, vos outils, tout ce que vous ne voulez plus réexpliquer. Rien ne se décide dans votre dos.",
        items: [
          "Le panneau « Mémoire » liste tout ce qu'il a retenu",
          "Chaque note se corrige ou se supprime",
          "Un interrupteur coupe tout, enregistrement compris",
        ],
        media: "aperçu, le panneau Mémoire",
        title: "Une mémoire que vous ouvrez quand vous voulez",
      },
      {
        n: "02",
        body: "Elle ne tombe pas d'un bloc à la fin : elle arrive mot après mot. Vous voyez tout de suite si elle part dans la bonne direction, et vous pouvez couper sans attendre.",
        items: [
          "Lisible dès le premier mot",
          "Interruptible en cours d'écriture",
          "L'assistant se choisit au premier message",
        ],
        media: "aperçu : une réponse en cours d'écriture",
        title: "La réponse s'écrit devant vous",
      },
      {
        n: "03",
        body: "Que ce soit une capture d'écran, une photo ou un fichier Word, Rabbit le lit et en parle avec vous. Sur les questions techniques, le code arrive en blocs prêts à copier.",
        items: [
          "Deux images par message",
          "PDF, Word, texte, Markdown, CSV",
          "Coloration du code et copie en un clic",
        ],
        media: "aperçu, une image commentée dans le fil",
        title: "Images et documents",
      },
    ],
    stepsTitle: "Comment on commence",
    stepsIntro: "Trois étapes",
    steps: [
      {
        n: "01",
        body: "Une adresse et un mot de passe suffisent. Le forfait se choisit ensuite, et se change quand vous voulez.",
        title: "Créez un compte",
      },
      {
        n: "02",
        body: "En langage courant. Joignez une image quand elle explique mieux que vous.",
        title: "Posez votre question",
      },
      {
        n: "03",
        body: "C'est là que ça se voit. Rabbit sait déjà à qui il parle, vous entrez directement dans le sujet.",
        title: "Revenez",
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
    intro: "Un pourcentage d'usage s'affiche en permanence dans l'app. Il repart à zéro chaque semaine, le même jour que celui de votre inscription. La mémoire, les documents joints et PinBot avec son ordinateur sont compris dans tous les forfaits : ce qui change de l'un à l'autre, c'est le volume.",
    tableTitle: "Ce que couvre chaque forfait",
    tableHead: [
      "Free",
      "Lite",
      "Pro",
      "Max",
      "Ultra",
    ],
    tableRows: [
      {
        label: "Mémoire persistante",
        values: ["Oui", "Oui", "Oui", "Oui", "Oui"],
      },
      {
        label: "Lecture d'images et de documents",
        values: ["Oui", "Oui", "Oui", "Oui", "Oui"],
      },
      {
        label: "Export de vos données",
        values: ["Oui", "Oui", "Oui", "Oui", "Oui"],
      },
      {
        label: "Support prioritaire",
        values: ["Non", "Non", "Oui", "Oui", "Oui"],
      },
      {
        label: "Avant-première des modèles",
        values: ["Non", "Non", "Non", "Oui", "Oui"],
      },
    ],
    tableNote: "Le volume se lit par rapport au forfait Free. Une réponse longue, une pièce jointe ou une tâche de PinBot pèsent plus qu'un simple message, et consomment donc le volume plus vite.",
    etudiantActif: true,
    etudiantRemise: "30",
    etudiantTitre: "Vous étudiez ?",
    etudiantTexte: "Les étudiantes et les étudiants paient {remise} % de moins, sur présentation d'une carte en cours de validité.",
    etudiantBouton: "Demander le tarif étudiant",
    etudiantNote: "Votre demande est examinée à la main : indiquez votre école, et tout ce qui permet de vérifier. Vous recevrez un e-mail dès qu'elle est tranchée.",
    faqTitle: "Questions fréquentes",
    faq: [
      {
        a: "L'envoi s'arrête jusqu'au renouvellement. Rien n'est facturé en plus sans que vous l'ayez demandé, et vos conversations restent lisibles.",
        q: "Que se passe-t-il quand j'arrive à 100 % ?",
      },
      {
        a: "Le temps pendant lequel l'ordinateur de PinBot est allumé : il démarre quand une tâche en a besoin et se met en veille après dix minutes sans activité. Elles se comptent au mois, à partir du jour de votre abonnement, et s'utilisent comme vous voulez, d'une traite ou en plusieurs fois. Celles qui restent ne se reportent pas.",
        q: "Qu'est-ce qu'une heure d'ordinateur ?",
      },
      {
        a: "PinBot continue sans écran : il cherche, lit, écrit et suit vos routines. Il ne retrouve son ordinateur qu'au renouvellement de vos heures.",
        q: "Et quand mes heures d'ordinateur sont épuisées ?",
      },
      {
        a: "Parce qu'un message n'est pas une unité fiable : une question rapide et la réécriture complète d'un site ne peuvent pas coûter la même chose.",
        q: "Pourquoi un pourcentage plutôt qu'un nombre de messages ?",
      },
      {
        a: "Non, jamais. Elles servent uniquement à vous répondre, et disparaissent avec votre compte si vous le supprimez. La confidentialité passe avant.",
        q: "Mes conversations servent-elles à entraîner une intelligence artificielle ?",
      },
      {
        a: "Ouvrez le panneau « Mémoire » : vous y voyez tout ce qu'il a retenu, en toutes lettres. Chaque note se corrige ou se supprime, et un interrupteur coupe l'ensemble.",
        q: "Que retient-il exactement de moi ?",
      },
      {
        a: "Sur nos serveurs, en Valais. Vos messages partent en revanche chez le prestataire qui rédige les réponses, sans votre nom ni votre adresse e-mail.",
        q: "Où sont mes données ?",
      },
      {
        a: "Oui, à tout moment, depuis vos paramètres. Le nouveau forfait s'applique dès la validation du paiement.",
        q: "Puis-je changer de forfait en cours de mois ?",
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
    // Le titre de l'accueil dans les résultats de recherche : « PinAI » seul
    // ne disait ni ce que c'est, ni pour qui.
    metaTitle: "PinAI · L'assistant IA en français qui se souvient de vous",
    metaDescription: "Assistant IA en français, avec une mémoire qui retient votre métier et PinBot, un agent qui travaille pour vous. Conçu en Valais, gratuit pour essayer.",
    footerTagline: "L'assistant de conversation qui ne repart pas de zéro. Fait en Valais.",
    copyright: "© 2026 PinAI by PinStudio",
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
        {
          kind: "switch",
          key: "brouillon",
          label: "Brouillon",
          hint: "Coché, la livraison reste invisible sur la page publique. De quoi préparer les notes d'une version avant de la mettre en ligne.",
        },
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
    intro: "Une livraison toutes les deux semaines environ. Les corrections mineures ne sont pas listées.",
    releases: [
      {
        date: "6 septembre 2026",
        image: "/televerse/10f2dd4c819b14c8.png",
        intro: "Plusieurs fonctionnalités ont été ajoutés à PinAI. Vous les trouverez dans la liste en dessous. ",
        items: [
          "NOUVEAU : Choix de l’effort de réponse par message : Par défaut, Rapide, Équilibrée ou Approfondie.",
          "NOUVEAU : Indicateur du temps de réflexion de PinAI pendant la préparation d’une réponse.",
          "NOUVEAU : Recherche sur le Web, activable directement depuis la zone de saisie.",
          "NOUVEAU : Génération d’images depuis une conversation.",
          "NOUVEAU : Quota de générations d’images inclus dans chaque forfait.",
          "NOUVEAU : Nombre d’images restantes affiché directement dans la zone de saisie.",
          "AMÉLIORÉ : Les réponses restent fluides pendant les demandes plus longues ou plus complexes.",
          "AMÉLIORÉ : Les réponses utilisent mieux le contexte de la conversation, la mémoire et les documents joints.",
          "AMÉLIORÉ : La génération d’images est plus compatible avec les différents modèles disponibles.",
          "AMÉLIORÉ : Les erreurs temporaires de génération sont mieux détectées et suivies afin d’améliorer la fiabilité du service.",
          "AMÉLIORÉ : Les actions de la zone de saisie s’affichent désormais dans une grille lisible sur mobile, avec le bouton d’envoi toujours accessible.",
          "AMÉLIORÉ : Les noms d’assistants trop longs se tronquent proprement sur mobile.",
          "CORRIGÉ : Le bouton d’arrêt interrompt désormais réellement une réponse en cours de génération.",
          "CORRIGÉ : Le bouton de recherche Web lance bien une recherche lorsque vous l’activez.",
          "CORRIGÉ : Le composeur mobile ne laisse plus les boutons Joindre, assistant, effort, Web et Image se chevaucher.",
        ],
        media: "",
        title: "Mise à jour majeure",
        version: "v0.2",
      },
      {
        date: "2 septembre 2026",
        image: "",
        intro: "Bonjour, \nNous avons effectues une mise à jour sur PinAI et les modèles Rabbit 1 \nVous trouverez les modifications et les ajouts dans la partie juste en dessous.\nCordialement, \nL'équipe de PinAI",
        items: [
          "NOUVEAU : Le quota passe d'un quota mensuelle à un quota semainier, aucun changement dans les quantités, le quota que vous aviez par mois est maintenant disponible par semaine.",
          "NOUVEAU : Le plan Ultra fait son arrivé dans notre gamme pour offrir aux utilisateurs ayant le besoin d'avoir plus de quota que Max la possibilité de l'avoir.",
          "AMÉLIORÉ : Le plan free est maintenant plus généreux.",
          "CORRIGÉ : Le modèle Rabbit 1 avait des soucis d'overthinking, ils sont maintenant corrrigés.",
          "CORRIGÉ : Mise à jour de sécurité.",
        ],
        media: "aucune image",
        title: "Mise à jour de PinAI",
        version: "v0.1.1",
      },
      {
        date: "2 septembre 2026",
        image: "",
        intro: "La première version en ligne. Conversation, mémoire, pièces jointes, comptes et forfaits : de quoi s'en servir tous les jours, en sachant que tout n'est pas encore rodé.",
        items: [
          "NOUVEAU : conversation avec mémoire d'une fois sur l'autre, consultable et modifiable.",
          "NOUVEAU : lecture d'images et de documents joints, PDF et Word compris.",
          "NOUVEAU : plusieurs assistants au choix, changeables en cours de conversation.",
          "NOUVEAU : comptes, forfaits et quota exprimé en pourcentage d'usage.",
        ],
        media: "aperçu : l'écran de conversation",
        title: "Première mise en service",
        version: "v0.1",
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

const console_: DocSpec = {
  key: "console",
  title: "Console API",
  description:
    "L'offre de bienvenue proposée aux développeurs. Le montant est réglé ici ; il est crédité une seule fois par compte, quand la personne le réclame.",
  fields: [
    {
      kind: "switch",
      key: "offreActive",
      label: "Proposer des crédits de bienvenue",
      hint: "Coupée, la fenêtre n'apparaît plus et l'offre n'est plus réclamable, même par quelqu'un qui connaîtrait l'adresse. Les crédits déjà accordés restent acquis.",
    },
    {
      kind: "text",
      key: "offreMontant",
      label: "Montant offert, en euros",
      hint: "Par exemple 0.10 pour dix centimes. Crédité une seule fois par compte : changer le montant n'accorde pas de complément à qui a déjà réclamé.",
    },
    { kind: "text", key: "offreTitre", label: "Fenêtre · titre" },
    {
      kind: "textarea",
      key: "offreTexte",
      label: "Fenêtre · texte",
      rows: 3,
      hint: "{montant} est remplacé par la somme offerte.",
    },
    { kind: "text", key: "offreBouton", label: "Fenêtre · bouton" },
  ],
  defaults: {
    offreActive: true,
    offreMontant: "0.10",
    offreTitre: "Vos premiers crédits sont offerts",
    offreTexte:
      "Nous vous offrons {montant} pour essayer l'API, sans carte bancaire. De quoi envoyer vos premières requêtes et voir ce que ça donne.",
    offreBouton: "Récupérer mes crédits",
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
  emails,
  console_,
];

export function docSpec(key: string) {
  return DOCUMENTS.find((d) => d.key === key);
}

/**
 * Ce que le volet « Réglages et e-mails » de la console affiche : les seuls
 * documents encore éditables, réduits à leurs champs éditables.
 */
export const DOCUMENTS_EDITABLES: DocSpec[] = DOCUMENTS.filter((d) =>
  estEditable(d.key)
).map((d) => ({
  ...d,
  fields: d.fields.filter((champ) => champEditable(d.key, champ.key)),
}));
