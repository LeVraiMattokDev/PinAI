import { textes } from "@/lib/textes";

/** Ce que lit un lecteur d'écran pendant la saisie d'un code case par case. */
export const T_CODE_SLOTS = textes(
  {
    aria: "Code à usage unique",
    accepte: "Code accepté",
    compte: (saisis: number, total: number) => `${saisis} chiffres sur ${total}`,
  },
  {
    aria: "One-time code",
    accepte: "Code accepted",
    compte: (saisis: number, total: number) => `${saisis} of ${total} digits`,
  },
);
