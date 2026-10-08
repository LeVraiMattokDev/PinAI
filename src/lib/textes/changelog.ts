import { textes } from "@/lib/textes";

/** L'habillage de la page des mises à jour ; les notes de version sont dans le document « changelog ». */
export const T_CHANGELOG = textes(
  {
    metaTitre: "Mises à jour",
    metaDescription: "Ce qui change dans PinAI, version par version : ce qui arrive, ce qui s'améliore, ce qui est corrigé.",
    surtitre: "Mises à jour",
    versions: "Versions",
    illustration: (version: string) => `Illustration de la version ${version}`,
    etiquettes: { NOUVEAU: "NOUVEAU", AMÉLIORÉ: "AMÉLIORÉ", CORRIGÉ: "CORRIGÉ" },
  },
  {
    metaTitre: "Updates",
    metaDescription: "What changes in PinAI, release by release: what's new, what's better, what's fixed.",
    surtitre: "Updates",
    versions: "Versions",
    illustration: (version) => `Illustration for version ${version}`,
    etiquettes: { NOUVEAU: "NEW", AMÉLIORÉ: "IMPROVED", CORRIGÉ: "FIXED" },
  },
);
