import { textes } from "@/lib/textes";

/**
 * La barre de saisie et la dictée, partagées par le chat et PinBot : une seule
 * zone, pour que les deux écrans disent « Envoyer » de la même façon.
 */
export const T_SAISIE = textes(
  {
    envoyer: "Envoyer",
    arreter: "Arrêter",
    effortReponse: "Effort de réponse",
    effort: "Effort",
    plusRapide: "Plus rapide",
    plusReflechi: "Plus réfléchi",
    assistantDecide: (defaut: string) => `${defaut} : l'assistant décide`,
    revenirA: (defaut: string) => `Revenir à « ${defaut} »`,
    commandes: "Commandes",
    sources: "Sources",
    rienNeCorrespond: (requete: string) => `Rien ne correspond à « ${requete} ».`,
    dictee: {
      arreter: "Arrêter la dictée",
      transcription: "Transcription en cours",
      dicter: "Dicter un message",
      microRefuse: "Le micro est refusé. Autorisez-le dans les réglages du navigateur pour dicter.",
      nonTranscrite: "La dictée n'a pas pu être transcrite.",
      aucuneParole: "Aucune parole reconnue. Rapprochez-vous du micro et réessayez.",
    },
  },
  {
    envoyer: "Send",
    arreter: "Stop",
    effortReponse: "Answer effort",
    effort: "Effort",
    plusRapide: "Faster",
    plusReflechi: "More considered",
    assistantDecide: (defaut: string) => `${defaut}: the assistant decides`,
    revenirA: (defaut: string) => `Back to "${defaut}"`,
    commandes: "Commands",
    sources: "Sources",
    rienNeCorrespond: (requete: string) => `Nothing matches "${requete}".`,
    dictee: {
      arreter: "Stop dictation",
      transcription: "Transcribing",
      dicter: "Dictate a message",
      microRefuse: "Microphone access is blocked. Allow it in your browser settings to dictate.",
      nonTranscrite: "The dictation could not be transcribed.",
      aucuneParole: "No speech recognised. Move closer to the microphone and try again.",
    },
  },
);
