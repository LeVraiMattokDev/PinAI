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
  // Court et vérifiable : chaque phrase dit ce que fait le produit, aucune ne
  // le vante. Les réponses de la FAQ décrivent ce que fait le code (mémoire
  // jointe en entière, recherche réservée aux documents d'équipe, lieux de
  // traitement de legal.ts) : corriger l'un, c'est corriger l'autre.
  defaults: {
    badge: "Fait à Granges, en Valais",
    title: "L'assistant qui se *souvient* de vous",
    subtitle: "Il retient votre métier, vos projets et votre façon d'écrire. Vous préparez {mot} sans tout réexpliquer.",
    rotatingWords: [
      "un devis",
      "un e-mail délicat",
      "le PV de la séance",
      "une lettre de motivation",
    ],
    promptExamples: [
      "Demandez quelque chose à PinAI…",
      "Résume ce PDF en dix lignes",
      "Réponds poliment à ce client mécontent",
      "Explique-moi cette facture d'électricité",
    ],
    suggestions: [
      "Rédiger un e-mail",
      "Résumer un document",
      "Corriger un texte",
      "Préparer une présentation",
      "Expliquer un concept",
    ],
    note: "Gratuit, sans carte bancaire.",
    previewEyebrow: "L'app",
    captionLabel: "Capture de l'app : une conversation avec PinAI.",
    previewTitle: "Une vraie conversation, sans retouche",
    featuresEyebrow: "Et aussi",
    featuresTitle: "Ce qu'il fait d'autre",
    features: [
      {
        n: "01",
        title: "Vos conversations restent les vôtres",
        body: "Elles n'entraînent aucune IA, ni la nôtre ni celle d'un autre. Votre compte et votre mémoire sont stockés dans nos locaux, à Granges.",
      },
      {
        n: "02",
        title: "Il lit ce que vous lui montrez",
        body: "Une photo, un PDF de 40 pages, un fichier Word. Joignez-le, posez votre question.",
      },
      {
        n: "03",
        title: "Il dessine, et il écoute",
        body: "Décrivez une image, il la dessine. Dictez votre message, il l'écrit.",
      },
    ],
    featuresLink: "Tout le produit →",
    memoryEyebrow: "Mémoire",
    memoryTitle: "Ce qu'il retient, vous le lisez.",
    memoryNotes: [
      "Préfère des réponses courtes, en points.",
      "Tient un atelier de menuiserie à Sion.",
      "Prépare l'assemblée générale du 14 novembre.",
      "Veut toujours les sources sur les recherches.",
    ],
    memoryFoot: "Une note vous gêne ? Un clic, elle disparaît.",
    faqTitle: "Questions fréquentes",
    faq: [
      {
        q: "Où sont mes données ?",
        a: "Votre compte, vos conversations et votre mémoire sont sur les serveurs de l'association PinStudio, dans ses locaux à Granges. Pour rédiger une réponse, vos messages passent par le prestataire qui fait tourner le modèle, parfois hors de Suisse. Jamais avec votre nom ni votre adresse e-mail.",
      },
      {
        q: "Mes conversations entraînent-elles une IA ?",
        a: "Non. Ni la nôtre, ni celle d'un autre.",
      },
      {
        q: "Comment se souvient-il de moi ?",
        a: "Par de courtes notes, que vous lisez, corrigez ou supprimez dans le panneau Mémoire. Toutes sont jointes à chaque message, sans tri caché : ce que vous lisez est exactement ce qu'il reçoit. Un interrupteur coupe tout.",
      },
      {
        q: "Et les documents de mon équipe ?",
        a: "Dans une équipe, PinAI cherche dans les documents partagés les passages utiles à chaque question. Un fichier joint à un message est lu en entier, jusqu'à 60 000 caractères.",
      },
      {
        q: "Combien ça coûte ?",
        a: "Free est gratuit, sans carte bancaire. Les forfaits payants commencent à 5 € par mois ; tout est sur la page Tarifs.",
      },
      {
        q: "En quelles langues ?",
        a: "L'app existe en français et en anglais. L'assistant répond dans la langue où vous lui écrivez.",
      },
    ],
    closingTitle: "Essayez-le cette semaine",
    closingBody: "Posez une première question. À la deuxième, il saura déjà à qui il parle.",
    closingCta: "Créer un compte gratuit",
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
    title: "Ce que PinAI fait pour vous",
    intro: "La plupart des assistants oublient tout entre deux visites. PinAI garde ce qui compte, et s'en sert.",
    blocks: [
      {
        n: "01",
        title: "Une mémoire que vous pouvez lire",
        body: "Il note ce qui ne change pas d'un jour à l'autre : votre langue, votre métier, vos outils. Vous voyez chaque note.",
        items: [
          "Le panneau Mémoire liste tout ce qu'il a retenu",
          "Chaque note se corrige ou se supprime",
          "Un interrupteur coupe tout",
        ],
        media: "aperçu, le panneau Mémoire",
      },
      {
        n: "02",
        title: "La réponse s'écrit devant vous",
        body: "Mot après mot. Vous voyez tout de suite si elle part dans la bonne direction, et vous l'arrêtez quand vous voulez.",
        items: [
          "Lisible dès le premier mot",
          "Interruptible à tout moment",
          "Trois assistants, du plus rapide au plus réfléchi",
        ],
        media: "aperçu : une réponse en cours d'écriture",
      },
      {
        n: "03",
        title: "Images et documents",
        body: "Capture d'écran, photo, fichier Word : il le lit et vous en parle. Le code arrive en blocs prêts à copier.",
        items: [
          "Deux images par message",
          "PDF, Word, texte, Markdown, CSV",
          "Il dessine aussi, sur simple description",
        ],
        media: "aperçu, une image commentée dans le fil",
      },
    ],
    stepsTitle: "Pour commencer",
    stepsIntro: "Trois étapes",
    steps: [
      {
        n: "01",
        title: "Créez un compte",
        body: "Une adresse e-mail suffit. Le forfait se choisit après, et se change quand vous voulez.",
      },
      {
        n: "02",
        title: "Posez votre question",
        body: "Comme à un collègue. Joignez une image quand elle dit mieux que vous.",
      },
      {
        n: "03",
        title: "Revenez",
        body: "C'est là que ça se voit : il sait déjà à qui il parle.",
      },
    ],
    closingTitle: "Le plus simple, c'est d'essayer",
    closingPrimary: "Créer un compte gratuit",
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
    intro: "Tout est compris dans chaque forfait : la mémoire, les documents, les images, PinBot et son ordinateur. Ce qui change, c'est le volume. Un pourcentage dans l'app vous dit où vous en êtes ; il repart à zéro chaque semaine.",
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
        a: "Parce qu'une question rapide et la réécriture d'un site entier ne coûtent pas la même chose.",
        q: "Pourquoi un pourcentage plutôt qu'un nombre de messages ?",
      },
      {
        a: "Non, jamais. Elles servent à vous répondre, et disparaissent avec votre compte.",
        q: "Mes conversations servent-elles à entraîner une intelligence artificielle ?",
      },
      {
        a: "Ouvrez le panneau Mémoire : tout y est, en toutes lettres. Chaque note se corrige ou se supprime.",
        q: "Que retient-il exactement de moi ?",
      },
      {
        a: "Sur nos serveurs, à Granges. Vos messages passent par le prestataire qui rédige les réponses, sans votre nom ni votre adresse e-mail.",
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
    metaTitle: "PinAI · L'assistant IA qui se souvient de vous",
    metaDescription: "Un assistant IA qui retient votre métier, et PinBot, un agent avec son propre ordinateur. Vos conversations n'entraînent aucune IA. Fait en Valais, gratuit pour essayer.",
    footerTagline: "L'assistant qui ne repart pas de zéro. Fait à Granges, en Valais.",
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
      "Ils vivent tous dans la même app et partagent la même mémoire. Ce qui change, c'est la manière de répondre : longueur, ton, niveau de détail. Vous en choisissez un au début de la conversation.",
    listTitle: "Les assistants disponibles",
    note: "La liste évolue : un assistant peut être ajouté, renommé ou retiré. Une conversation garde l'assistant avec lequel elle a commencé, même s'il quitte la liste.",
    closingTitle: "Le choix se fait dans la conversation",
    closingBody:
      "Le sélecteur se trouve sous la zone de saisie, au premier message.",
    closingCta: "Ouvrir le chat",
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
      "Une question, une panne, une idée : écrivez à contact@pinstudio.ch. PinStudio est une petite association, et c'est une personne qui vous répond.",
    email: "contact@pinstudio.ch",
    subjects: [
      {
        label: "Une question sur PinAI",
        ph: "Dites-nous ce que vous cherchez à faire.",
      },
      {
        label: "Quelque chose ne marche pas",
        ph: "Décrivez ce qui bloque. La date et l'heure de la conversation concernée nous aident à trouver la cause.",
      },
      {
        label: "Facturation",
        ph: "Numéro de facture ou adresse e-mail du compte concerné.",
      },
      {
        label: "Associations et écoles",
        ph: "Présentez votre structure en deux mots et dites-nous comment vous utiliseriez PinAI.",
      },
    ],
    cards: [
      {
        title: "Une panne en cours ?",
        body: "La page de statut indique ce qui fonctionne et les incidents en cours. Consultez-la avant d'écrire.",
        cta: "Voir le statut →",
        href: "/statut",
      },
      {
        title: "Associations et écoles",
        body: "Tarif réduit sur demande. Écrivez-nous en présentant votre structure.",
        cta: "Voir les tarifs →",
        href: "/tarifs",
      },
      {
        title: "Vos données",
        body: "Pour consulter, corriger ou supprimer vos données, la politique de confidentialité explique quoi demander et à qui.",
        cta: "Lire la politique de confidentialité →",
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
        intro: "L'effort de réponse, la recherche sur le Web et la génération d'images arrivent dans la conversation.",
        items: [
          "NOUVEAU : Choix de l’effort de réponse pour chaque message : Par défaut, Rapide, Équilibrée ou Approfondie.",
          "NOUVEAU : Le temps de réflexion de PinAI s’affiche pendant qu’il prépare une réponse.",
          "NOUVEAU : Recherche sur le Web, activable depuis la zone de saisie.",
          "NOUVEAU : Génération d’images depuis une conversation.",
          "NOUVEAU : Quota de générations d’images inclus dans chaque forfait.",
          "NOUVEAU : Nombre d’images restantes affiché dans la zone de saisie.",
          "AMÉLIORÉ : Les réponses restent fluides pendant les demandes longues ou complexes.",
          "AMÉLIORÉ : Les réponses tiennent mieux compte de la conversation, de la mémoire et des documents joints.",
          "AMÉLIORÉ : La génération d’images fonctionne avec davantage de modèles.",
          "AMÉLIORÉ : Les erreurs temporaires de génération sont mieux détectées et suivies, pour un service plus fiable.",
          "AMÉLIORÉ : Sur mobile, les actions de la zone de saisie tiennent dans une grille lisible, et le bouton d’envoi reste toujours accessible.",
          "AMÉLIORÉ : Les noms d’assistants trop longs se tronquent proprement sur mobile.",
          "CORRIGÉ : Le bouton d’arrêt interrompt réellement la réponse en cours.",
          "CORRIGÉ : Le bouton de recherche Web lance bien une recherche quand vous l’activez.",
          "CORRIGÉ : Sur mobile, les boutons Joindre, assistant, effort, Web et Image ne se chevauchent plus.",
        ],
        media: "Aperçu de la version 0.2",
        title: "Effort de réponse, recherche Web et images",
        version: "v0.2",
      },
      {
        date: "2 septembre 2026",
        intro: "Le quota devient hebdomadaire, le forfait Ultra arrive, et Rabbit 1 réfléchit moins longtemps avant de répondre.",
        items: [
          "NOUVEAU : Le quota passe de mensuel à hebdomadaire, sans changer les quantités : ce que vous aviez par mois est maintenant disponible chaque semaine.",
          "NOUVEAU : Le forfait Ultra arrive, pour qui a besoin de plus que Max.",
          "AMÉLIORÉ : Le forfait Free est plus généreux.",
          "CORRIGÉ : Rabbit 1 ne réfléchit plus trop longtemps avant de répondre.",
          "CORRIGÉ : Mise à jour de sécurité.",
        ],
        media: "Illustration de la version 0.1.1",
        title: "Quota hebdomadaire et forfait Ultra",
        version: "v0.1.1",
      },
      {
        date: "2 septembre 2026",
        intro: "La première version en ligne : conversation, mémoire, pièces jointes, comptes et forfaits. Utilisable au quotidien, pas encore tout à fait rodée.",
        items: [
          "NOUVEAU : conversation avec une mémoire qui tient d'une fois sur l'autre, consultable et modifiable.",
          "NOUVEAU : lecture des images et des documents joints, PDF et Word compris.",
          "NOUVEAU : plusieurs assistants au choix, changeables en cours de conversation.",
          "NOUVEAU : comptes, forfaits et quota exprimé en pourcentage d'usage.",
        ],
        media: "Aperçu de l'écran de conversation",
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
