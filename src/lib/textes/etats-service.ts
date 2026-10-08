import { textes } from "@/lib/textes";

/**
 * Le vocabulaire des états de service, pour la page de statut et le pied de
 * page. La console garde les libellés français de lib/status.ts : elle n'est
 * pas traduite.
 */
export const T_ETATS_SERVICE = textes(
  {
    service: {
      OPERATIONAL: "Opérationnel",
      DEGRADED: "Dégradé",
      OUTAGE: "En panne",
      MAINTENANCE: "En maintenance",
    },
    gravite: {
      DEGRADED: "Dégradé",
      OUTAGE: "Panne",
      MAINTENANCE: "Maintenance",
    },
    suivi: {
      INVESTIGATING: "En cours d'analyse",
      IDENTIFIED: "Cause identifiée",
      MONITORING: "Sous surveillance",
      RESOLVED: "Résolu",
    },
    global: {
      OPERATIONAL: "Tous les services sont opérationnels",
      DEGRADED: "Service dégradé",
      OUTAGE: "Une panne est en cours",
      MAINTENANCE: "Maintenance en cours",
    },
  },
  {
    service: {
      OPERATIONAL: "Operational",
      DEGRADED: "Degraded",
      OUTAGE: "Down",
      MAINTENANCE: "Under maintenance",
    },
    gravite: {
      DEGRADED: "Degraded",
      OUTAGE: "Outage",
      MAINTENANCE: "Maintenance",
    },
    suivi: {
      INVESTIGATING: "Investigating",
      IDENTIFIED: "Cause identified",
      MONITORING: "Monitoring",
      RESOLVED: "Resolved",
    },
    global: {
      OPERATIONAL: "All services are operational",
      DEGRADED: "Degraded service",
      OUTAGE: "An outage is in progress",
      MAINTENANCE: "Maintenance in progress",
    },
  },
);

export const T_STATUT = textes(
  {
    metaTitre: "Statut des services",
    metaDescription: "L'état des services de PinAI en temps réel, et l'historique des incidents.",
    titre: "Statut des services",
    derniereVerification: (quand: string) => `Dernière vérification : ${quand}`,
    composants: "Composants",
    aucunService: "Aucun service déclaré pour l'instant.",
    servicesOperationnels: "Services opérationnels",
    aucunServiceDeclare: "aucun service déclaré",
    enCeMoment: "en ce moment",
    incidentsOuverts: "Incidents ouverts",
    rienEnCours: "rien en cours",
    suiviEnCours: "suivi en cours",
    dernierClos: "Dernier incident clos",
    aucunADate: "aucun à ce jour",
    historique: "Historique des incidents",
    aucunIncident: "Aucun incident publié à ce jour.",
    prevenir: "Pour être prévenu des incidents, écrivez-nous à ",
  },
  {
    metaTitre: "Service status",
    metaDescription: "Live status of PinAI's services, and the incident history.",
    titre: "Service status",
    derniereVerification: (quand) => `Last checked: ${quand}`,
    composants: "Components",
    aucunService: "No services listed yet.",
    servicesOperationnels: "Services operational",
    aucunServiceDeclare: "no services listed",
    enCeMoment: "right now",
    incidentsOuverts: "Open incidents",
    rienEnCours: "none right now",
    suiviEnCours: "updates in progress",
    dernierClos: "Last resolved incident",
    aucunADate: "none so far",
    historique: "Incident history",
    aucunIncident: "No incidents published so far.",
    prevenir: "To hear about incidents, write to ",
  },
);
