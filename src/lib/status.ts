import { c } from "@/lib/theme";

/**
 * Vocabulaire partagé entre la page de statut publique et la console.
 * Aucune dépendance serveur : le client l'importe aussi.
 */

export type ServiceState =
  | "OPERATIONAL"
  | "DEGRADED"
  | "OUTAGE"
  | "MAINTENANCE";

export type IncidentSeverity = "DEGRADED" | "OUTAGE" | "MAINTENANCE";

export type IncidentStatus =
  | "INVESTIGATING"
  | "IDENTIFIED"
  | "MONITORING"
  | "RESOLVED";

export const SERVICE_STATES: Record<
  ServiceState,
  { label: string; dot: string; text: string }
> = {
  OPERATIONAL: { label: "Opérationnel", dot: "#5F7A47", text: c.greenText },
  // Le texte « Dégradé » se pose sur `amberBg` dans le bandeau de tête :
  // `#9C6B22` n'y tenait que 3,97:1. `#82560F` donne 5,11:1 sur `amberBg` et
  // 5,79:1 sur `paper`.
  DEGRADED: { label: "Dégradé", dot: c.amber, text: "#82560F" },
  OUTAGE: { label: "En panne", dot: c.red, text: c.red },
  MAINTENANCE: { label: "En maintenance", dot: "#7B6A4E", text: c.muted },
};

export const INCIDENT_SEVERITIES: Record<
  IncidentSeverity,
  { label: string; bg: string }
> = {
  DEGRADED: { label: "Dégradé", bg: c.amberBg },
  OUTAGE: { label: "Panne", bg: c.redBg },
  MAINTENANCE: { label: "Maintenance", bg: c.clay },
};

export const INCIDENT_STATUSES: Record<IncidentStatus, string> = {
  INVESTIGATING: "En cours d'analyse",
  IDENTIFIED: "Cause identifiée",
  MONITORING: "Sous surveillance",
  RESOLVED: "Résolu",
};

/**
 * État global affiché en haut de la page de statut et dans le pied de page :
 * le plus grave des états de service l'emporte.
 */
export function overallState(states: ServiceState[]): ServiceState {
  if (states.includes("OUTAGE")) return "OUTAGE";
  if (states.includes("DEGRADED")) return "DEGRADED";
  if (states.includes("MAINTENANCE")) return "MAINTENANCE";
  return "OPERATIONAL";
}

export function overallLabel(state: ServiceState) {
  switch (state) {
    case "OUTAGE":
      return "Une panne est en cours";
    case "DEGRADED":
      return "Service dégradé";
    case "MAINTENANCE":
      return "Maintenance en cours";
    default:
      return "Tous les services sont opérationnels";
  }
}

/** Fond du bandeau de tête, assorti à l'état global. */
export function overallBackground(state: ServiceState) {
  switch (state) {
    case "OUTAGE":
      return c.redBg;
    case "DEGRADED":
      return c.amberBg;
    case "MAINTENANCE":
      return c.sand;
    default:
      return c.greenBg;
  }
}
