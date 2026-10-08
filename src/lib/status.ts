import type { Langue } from "@/lib/langue-rules";
import { T_ETATS_SERVICE } from "@/lib/textes/etats-service";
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

// Les libellés français de la console, tirés de la même source que la page publique.
const FR = T_ETATS_SERVICE.fr;

export const SERVICE_STATES: Record<
  ServiceState,
  { label: string; dot: string; text: string }
> = {
  OPERATIONAL: { label: FR.service.OPERATIONAL, dot: c.green, text: c.greenText },
  DEGRADED: { label: FR.service.DEGRADED, dot: c.amber, text: c.amber },
  OUTAGE: { label: FR.service.OUTAGE, dot: c.red, text: c.red },
  MAINTENANCE: { label: FR.service.MAINTENANCE, dot: c.faint, text: c.muted },
};

export const INCIDENT_SEVERITIES: Record<
  IncidentSeverity,
  { label: string; bg: string }
> = {
  DEGRADED: { label: FR.gravite.DEGRADED, bg: c.amberBg },
  OUTAGE: { label: FR.gravite.OUTAGE, bg: c.redBg },
  MAINTENANCE: { label: FR.gravite.MAINTENANCE, bg: c.clay },
};

export const INCIDENT_STATUSES: Record<IncidentStatus, string> = FR.suivi;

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

export function overallLabel(state: ServiceState, langue: Langue = "fr") {
  return T_ETATS_SERVICE[langue].global[state];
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
