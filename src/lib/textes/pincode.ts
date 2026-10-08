import { textes } from "@/lib/textes";

/**
 * La page PinCode et son installateur.
 *
 * Les commandes elles-mêmes (`pincode login`, `/model`…) ne se traduisent
 * pas : ce sont celles que le terminal attend.
 */
export const T_PINCODE = textes(
  {
    metaTitre: "PinCode",
    metaDescription:
      "Installez PinCode, connectez votre compte PinAI et travaillez sur vos projets depuis le terminal.",

    surtitre: "PINCODE · AGENT DE PROGRAMMATION",
    titre: "Un agent de programmation dans votre terminal.",
    intro:
      "Décrivez ce que vous voulez créer, modifier ou corriger. PinCode lit le projet, modifie les fichiers avec votre accord et affiche chaque étape.",
    installer: "Installer PinCode",
    voirUtilisation: "Voir comment l'utiliser →",
    plateformes: "Plateformes prises en charge",

    exemple: "Exemple d'utilisation de PinCode",
    exempleProjet: "PinCode · mon-projet",
    exempleVous: "Vous ›",
    exempleDemande: "Ajoute une page de contact responsive.",
    exempleExamen: "J'examine la structure du projet…",
    exempleAction1: "✓ Lecture des composants existants",
    exempleAction2: "✓ Création de la page et vérification",
    exempleFin: "La page est prête. Elle reprend le style du site et s'adapte aux mobiles.",

    installSurtitre: "INSTALLATION",
    installTitre: "Une seule commande.",
    installIntro: "Choisissez votre système et collez la commande dans son terminal.",

    etapesSurtitre: "PREMIERS PAS",
    etapesTitre: "De l'installation à la première modification.",
    etapes: [
      {
        titre: "Installez PinCode",
        texte: "Copiez la commande pour votre système. Node.js n'est pas nécessaire : tout est inclus.",
      },
      {
        titre: "Connectez votre compte",
        texte: "Lancez « pincode login ». Le navigateur s'ouvre sur PinAI pour autoriser la connexion, sans clé à copier.",
      },
      {
        titre: "Ouvrez votre projet",
        texte: "Placez-vous dans le dossier du projet, lancez « pincode » et décrivez ce que vous voulez construire ou corriger.",
      },
    ],
    dansLeTerminal: "Dans le terminal",
    dossierExemple: "mon-projet",
    ensuite:
      "Ensuite, écrivez comme vous parleriez : « trouve pourquoi les tests échouent », « ajoute un formulaire », « explique-moi cette partie du projet ».",

    commandesSurtitre: "COMMANDES",
    commandesTitre: "Les commandes utiles.",
    commandesAvant: "Tapez ",
    commandesApres: " dans PinCode pour voir les suggestions.",
    commandes: {
      model: "Choisir un modèle disponible avec votre forfait.",
      effort: "Choisir entre une réponse rapide et une réflexion approfondie.",
      new: "Commencer une nouvelle session dans le projet.",
      help: "Afficher toutes les commandes.",
      stop: "Arrêter la génération en cours.",
      uninstall: "Désinstaller PinCode de l'ordinateur.",
    },

    compteSurtitre: "VOTRE COMPTE PINAI",
    compteTitre: "Pas de nouvelle clé à gérer.",
    compteTexte:
      "PinCode se connecte à PinAI par une autorisation dans le navigateur. Il utilise les modèles de votre forfait et puise dans la même utilisation que le reste de PinAI.",
    garanties: [
      { titre: "Vos fichiers restent locaux.", texte: "PinCode travaille dans le dossier depuis lequel vous le lancez." },
      { titre: "Chaque action est visible.", texte: "Vous voyez ce que l'agent lit, modifie et vérifie." },
      { titre: "Vous gardez la main.", texte: "Les écritures et les commandes sensibles demandent votre confirmation." },
    ],

    aideSurtitre: "BESOIN D'AIDE ?",
    aideTitre: "Les blocages courants.",
    aide: [
      {
        titre: "La commande n'est pas reconnue",
        avant: "Fermez et rouvrez le terminal après l'installation. Sur macOS ou Linux, vous pouvez aussi lancer ",
        code: "~/.local/bin/pincode",
        apres: ".",
      },
      {
        titre: "La connexion n'aboutit pas",
        avant: "Relancez ",
        code: "pincode login",
        apres: ", gardez le terminal ouvert et terminez l'autorisation dans le navigateur.",
      },
      {
        titre: "Le mauvais modèle est sélectionné",
        avant: "Utilisez ",
        code: "/model",
        apres: ". PinCode ne propose que les modèles disponibles avec votre compte.",
      },
    ],
    toujoursBloque: "Toujours bloqué ? ",
    discord: "Demander de l'aide sur Discord ↗",

    systeme: "Système d'exploitation",
    windows: "Windows 10 ou plus récent · x64",
    macos: "Apple Silicon ou Intel · macOS 10.15+",
    linux: "Distribution x64 récente",
    copie: "Copié",
    copier: "Copier",
    integrite: "L'installateur choisit la bonne version et vérifie son intégrité avant d'installer.",
  },
  {
    metaTitre: "PinCode",
    metaDescription: "Install PinCode, connect your PinAI account and work on your projects from the terminal.",

    surtitre: "PINCODE · CODING AGENT",
    titre: "A coding agent in your terminal.",
    intro:
      "Describe what you want to build, change or fix. PinCode reads the project, edits files with your approval and shows every step.",
    installer: "Install PinCode",
    voirUtilisation: "See how to use it →",
    plateformes: "Supported platforms",

    exemple: "Example PinCode session",
    exempleProjet: "PinCode · my-project",
    exempleVous: "You ›",
    exempleDemande: "Add a responsive contact page.",
    exempleExamen: "Looking at the project structure…",
    exempleAction1: "✓ Read the existing components",
    exempleAction2: "✓ Created the page and checked it",
    exempleFin: "The page is ready. It uses the site's styles and works on mobile.",

    installSurtitre: "INSTALL",
    installTitre: "One command.",
    installIntro: "Pick your system and paste the command into its terminal.",

    etapesSurtitre: "GETTING STARTED",
    etapesTitre: "From install to your first change.",
    etapes: [
      {
        titre: "Install PinCode",
        texte: "Copy the command for your system. You don't need Node.js: everything is included.",
      },
      {
        titre: "Connect your account",
        texte: "Run “pincode login”. Your browser opens PinAI so you can approve the connection, with no key to copy.",
      },
      {
        titre: "Open your project",
        texte: "Go to the project folder, run “pincode” and describe what you want to build or fix.",
      },
    ],
    dansLeTerminal: "In the terminal",
    dossierExemple: "my-project",
    ensuite:
      "Then write as you would speak: “find out why the tests fail”, “add a form”, “explain this part of the project to me”.",

    commandesSurtitre: "COMMANDS",
    commandesTitre: "Useful commands.",
    commandesAvant: "Type ",
    commandesApres: " in PinCode to see suggestions.",
    commandes: {
      model: "Choose a model available on your plan.",
      effort: "Choose between a quick answer and deeper thinking.",
      new: "Start a new session in the project.",
      help: "List every command.",
      stop: "Stop the current generation.",
      uninstall: "Remove PinCode from your computer.",
    },

    compteSurtitre: "YOUR PINAI ACCOUNT",
    compteTitre: "No new key to manage.",
    compteTexte:
      "PinCode connects to PinAI through an approval in your browser. It uses the models on your plan and draws on the same usage as the rest of PinAI.",
    garanties: [
      { titre: "Your files stay local.", texte: "PinCode works in the folder you start it from." },
      { titre: "Every action is visible.", texte: "You see what the agent reads, changes and checks." },
      { titre: "You stay in control.", texte: "Writing files and sensitive commands need your confirmation." },
    ],

    aideSurtitre: "NEED HELP?",
    aideTitre: "Common problems.",
    aide: [
      {
        titre: "The command isn't recognised",
        avant: "Close and reopen the terminal after installing. On macOS or Linux you can also run ",
        code: "~/.local/bin/pincode",
        apres: ".",
      },
      {
        titre: "The login doesn't finish",
        avant: "Run ",
        code: "pincode login",
        apres: " again, keep the terminal open and finish the approval in your browser.",
      },
      {
        titre: "The wrong model is selected",
        avant: "Use ",
        code: "/model",
        apres: ". PinCode only offers the models available on your account.",
      },
    ],
    toujoursBloque: "Still stuck? ",
    discord: "Ask for help on Discord ↗",

    systeme: "Operating system",
    windows: "Windows 10 or later · x64",
    macos: "Apple Silicon or Intel · macOS 10.15+",
    linux: "Recent x64 distribution",
    copie: "Copied",
    copier: "Copy",
    integrite: "The installer picks the right version and checks its integrity before installing.",
  },
);
