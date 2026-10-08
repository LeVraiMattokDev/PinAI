import { textes } from "@/lib/textes";

/** L'état de la vérification anti-robot, sous les champs de connexion. */
export const T_CAPTCHA = textes(
  {
    reussie: "Vérification anti-robot réussie",
    calcul: "Vérification anti-robot…",
    impossible: "Vérification anti-robot impossible.",
    reessayer: "Réessayer",
  },
  {
    reussie: "Bot check passed",
    calcul: "Checking you're not a bot…",
    impossible: "Bot check unavailable.",
    reessayer: "Try again",
  },
);
