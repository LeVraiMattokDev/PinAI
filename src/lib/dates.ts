/**
 * Fuseau horaire des dates affichées.
 *
 * Sans consigne, `Intl` suit celui de la machine : un serveur réglé en UTC
 * affichait 05:57 pour un message envoyé à 07:57, deux heures plus tôt que la
 * réalité. Les dates de PinAI sont celles de l'association, pas celles du
 * datacenter — même le jour où le serveur déménage.
 */
export const FUSEAU = "Europe/Zurich";
