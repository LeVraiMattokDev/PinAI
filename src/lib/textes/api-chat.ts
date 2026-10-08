import { textes } from "@/lib/textes";

/**
 * Les erreurs que renvoient les routes de l'application de chat : le
 * navigateur les affiche telles quelles, elles doivent donc arriver dans la
 * langue de l'interface.
 *
 * Les schémas Zod sont déclarés hors de la requête : leurs messages y sont des
 * clés de `validation`, traduites au moment de répondre.
 */
export const T_API_CHAT = textes(
  {
    nonConnecte: "Non connecté.",
    connexionRequise: "Connexion requise.",
    requeteInvalide: "Requête invalide.",
    quotaAtteint: "Vous avez atteint la limite incluse dans votre forfait pour cette semaine.",
    validation: {
      messageVide: "Le message est vide.",
      messageTropLong: "Le message dépasse 20 000 caractères.",
      imageInvalide: "Image jointe invalide.",
      importTropCourt: "Le texte collé est trop court pour en tirer quoi que ce soit.",
      importTropLong:
        "Le texte collé dépasse 200 000 caractères. Ce n'est plus une mémoire, gardez-en l'essentiel.",
    },
    chat: {
      tropVite: "Vous envoyez des messages trop vite. Patientez quelques secondes.",
      tropDepuisConnexion: "Trop de messages depuis cette connexion. Patientez un instant.",
      emailNonConfirme:
        "Confirmez votre adresse e-mail pour commencer à écrire. Le lien est dans votre boîte, et se redemande depuis vos paramètres.",
      quotaAtteint:
        "Vous avez atteint la limite incluse dans votre forfait pour cette semaine. Elle repart à zéro dans quelques jours.",
      messageIntrouvable: "Message introuvable.",
    },
    conversationIntrouvable: "Conversation introuvable.",
    rechercheTropFrequente: "Recherche trop fréquente.",
    titreInvalide: "Titre invalide.",
    noteInvalide: "Note invalide.",
    noteIntrouvable: "Note introuvable.",
    appareilIntrouvable: "Appareil introuvable.",
    import: {
      tropDEssais: "Trop d'essais d'affilée. Patientez.",
      tropDImports: "Trop d'imports depuis cette connexion.",
      memoireCoupee: "La mémoire est désactivée sur ce compte : il n'y a nulle part où ranger ces notes.",
      reponseCoupee: "PinAI n'a pas réussi à trier ce texte d'un seul tenant. Réessayez, ou retirez-en une partie.",
      reponseIllisible: "PinAI n'a pas su lire ce que le modèle a répondu. Réessayez dans un moment.",
      rienARetenir:
        "Rien à retenir dans ce texte. Vérifiez que vous avez bien collé la réponse de l'autre assistant.",
    },
    dictee: {
      tropDeDictees: "Trop de dictées d'affilée. Patientez un instant.",
      budgetAtteint: "Votre budget de la semaine est atteint.",
      nonTranscrite: "La dictée n'a pas pu être transcrite. Réessayez.",
      lecture: {
        vide: "Aucun son reçu.",
        format: "Format audio non pris en charge.",
        longue: "Dictée trop longue : deux minutes au plus.",
        illisible: "Son illisible.",
      },
    },
    fichiers: {
      tropDAffilee: "Trop de fichiers d'affilée. Réessayez dans une minute.",
      tropDepuisConnexion: "Trop de fichiers depuis cette connexion. Patientez un instant.",
      aucunFichier: "Aucun fichier reçu.",
      tropLourd: (nom: string) => `« ${nom} » dépasse 15 Mo.`,
      formatIllisible: (nom: string) =>
        `« ${nom} » n'est pas un format lisible. PDF, Word, texte, Markdown, CSV ou JSON.`,
      sansTexte: (nom: string) =>
        `« ${nom} » ne contient aucun texte lisible. Un PDF scanné est une image de page : il faudrait une reconnaissance de caractères, que PinAI ne fait pas.`,
      nonLu: (nom: string) => `« ${nom} » n'a pas pu être lu.`,
    },
  },
  {
    nonConnecte: "Not signed in.",
    connexionRequise: "Sign-in required.",
    requeteInvalide: "Invalid request.",
    quotaAtteint: "You have reached the limit included in your plan for this week.",
    validation: {
      messageVide: "The message is empty.",
      messageTropLong: "The message is longer than 20,000 characters.",
      imageInvalide: "Invalid attached image.",
      importTropCourt: "The pasted text is too short to get anything from.",
      importTropLong:
        "The pasted text is longer than 200,000 characters. That is no longer a memory, keep the essentials.",
    },
    chat: {
      tropVite: "You are sending messages too fast. Wait a few seconds.",
      tropDepuisConnexion: "Too many messages from this connection. Wait a moment.",
      emailNonConfirme:
        "Confirm your email address to start writing. The link is in your inbox, and you can request a new one from your settings.",
      quotaAtteint:
        "You have reached the limit included in your plan for this week. It resets in a few days.",
      messageIntrouvable: "Message not found.",
    },
    conversationIntrouvable: "Conversation not found.",
    rechercheTropFrequente: "Too many searches.",
    titreInvalide: "Invalid title.",
    noteInvalide: "Invalid note.",
    noteIntrouvable: "Note not found.",
    appareilIntrouvable: "Device not found.",
    import: {
      tropDEssais: "Too many attempts in a row. Please wait.",
      tropDImports: "Too many imports from this connection.",
      memoireCoupee: "Memory is turned off on this account, so there is nowhere to keep these notes.",
      reponseCoupee: "PinAI could not sort this text in one go. Try again, or remove part of it.",
      reponseIllisible: "PinAI could not read the answer it got. Try again in a moment.",
      rienARetenir:
        "Nothing worth remembering in this text. Check that you pasted the other assistant's answer.",
    },
    dictee: {
      tropDeDictees: "Too many dictations in a row. Wait a moment.",
      budgetAtteint: "Your budget for the week has been reached.",
      nonTranscrite: "The dictation could not be transcribed. Try again.",
      lecture: {
        vide: "No sound received.",
        format: "Audio format not supported.",
        longue: "Dictation too long: two minutes at most.",
        illisible: "Unreadable audio.",
      },
    },
    fichiers: {
      tropDAffilee: "Too many files in a row. Try again in a minute.",
      tropDepuisConnexion: "Too many files from this connection. Wait a moment.",
      aucunFichier: "No file received.",
      tropLourd: (nom: string) => `"${nom}" is larger than 15 MB.`,
      formatIllisible: (nom: string) =>
        `"${nom}" is not a readable format. Use PDF, Word, text, Markdown, CSV or JSON.`,
      sansTexte: (nom: string) =>
        `"${nom}" contains no readable text. A scanned PDF is an image of a page: it would need character recognition, which PinAI does not do.`,
      nonLu: (nom: string) => `"${nom}" could not be read.`,
    },
  },
);

/** Une clé de `validation`, posée comme message dans un schéma Zod. */
export type CleValidation = keyof (typeof T_API_CHAT)["fr"]["validation"];

/**
 * Le message d'une erreur Zod dans la langue voulue. Un message qui n'est pas
 * une clé connue (contrôle ajouté sans traduction) retombe sur « Requête
 * invalide » plutôt que d'afficher une clé brute.
 */
export function messageDeValidation(
  t: (typeof T_API_CHAT)["fr"],
  message: string | undefined,
): string {
  return message && message in t.validation
    ? t.validation[message as CleValidation]
    : t.requeteInvalide;
}

/**
 * Les erreurs du modèle, ramenées à une phrase qui ne nomme ni le
 * fournisseur ni le modèle. Lu par `messagePourUtilisateur` dans `llm.ts`.
 */
export const T_ERREURS_MODELE = textes(
  {
    generique: "PinAI n'a pas pu répondre. Réessayez dans un instant.",
    tropDeDemandes: "Trop de demandes en ce moment. Attendez quelques secondes et renvoyez votre message.",
    indisponibleSuivi: "PinAI est momentanément indisponible. L'équipe est prévenue, réessayez plus tard.",
    tropLongue: "Cette conversation est devenue trop longue. Ouvrez-en une nouvelle pour continuer.",
    outils: "Cet assistant ne prend pas en charge les appels d'outils. Choisissez-en un autre.",
    demandeRefusee: "PinAI n'a pas pu traiter cette demande. Reformulez, ou retirez la pièce jointe.",
    indisponible: "PinAI est momentanément indisponible. L'équipe est prévenue.",
    serviceMuet: "Le service ne répond pas en ce moment. Réessayez dans une minute.",
  },
  {
    generique: "PinAI could not answer. Try again in a moment.",
    tropDeDemandes: "Too many requests right now. Wait a few seconds and send your message again.",
    indisponibleSuivi: "PinAI is temporarily unavailable. The team has been told, try again later.",
    tropLongue: "This conversation has grown too long. Start a new one to carry on.",
    outils: "This assistant does not support tool calls. Choose another one.",
    demandeRefusee: "PinAI could not process this request. Rephrase it, or remove the attachment.",
    indisponible: "PinAI is temporarily unavailable. The team has been told.",
    serviceMuet: "The service is not responding right now. Try again in a minute.",
  },
);
