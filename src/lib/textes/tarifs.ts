import { textes } from "@/lib/textes";

/**
 * La page Tarifs et l'encadré du tarif étudiant.
 *
 * Les noms, accroches et listes des forfaits viennent de la base et restent
 * tels que la console les a saisis : seul l'habillage est traduit ici.
 */

/** « Lite et Pro », « Lite, Pro et Max » : une liste qui se lit. */
function liste(noms: string[], et: string): string {
  if (noms.length <= 1) return noms[0] ?? "";
  return `${noms.slice(0, -1).join(", ")} ${et} ${noms[noms.length - 1]}`;
}

export const T_TARIFS = textes(
  {
    metaTitre: "Tarifs",
    metaDescription: "Les forfaits PinAI et leur prix. Le compte gratuit ne demande pas de carte bancaire.",

    erreurSouscription: "La souscription a échoué.",
    serveurMuet: "Le serveur n'a pas répondu.",
    parAn: (montant: string, pct: number | null) => `soit ${montant} par an${pct ? ` · −${pct} %` : ""}`,
    ouAnnuel: (prix: string) => `ou ${prix} à l'année`,

    volume: "Volume",
    reference: "Référence",
    ordinateurPinbot: "Ordinateur PinBot",
    heuresMois: (h: number) => `${h} h / mois`,
    sansOrdinateur: "Sans ordinateur",

    forfaitActuel: "Votre forfait actuel",
    creerCompte: "Créer un compte gratuit",
    choisir: (nom: string) => `Choisir ${nom}`,
    sAbonner: (nom: string) => `S'abonner à ${nom}`,
    passerA: (nom: string) => `Passer à ${nom}`,
    redirection: "Redirection…",
    nousEcrire: "Nous écrire",

    remiseAffichee: (pct: number) =>
      `Prix mensuels avec la remise étudiante de ${pct} %, sur les forfaits concernés. Les autres restent au plein tarif.`,
    aucunForfait: "Aucun forfait publié pour l'instant.",

    periodicite: "Périodicité",
    mensuel: "Mensuel",
    annuel: "Annuel",
    remisePct: (pct: number) => `−${pct} %`,

    critere: "Critère",
    prix: "Prix",
    prixAnnee: "Prix à l'année",
    parMois: (prix: string) => `${prix} / mois`,
    volumeUsage: "Volume d'usage",
    images: "Génération d'images",
    comprise: "Comprise",
    ordinateurDePinbot: "Ordinateur de PinBot",
    tarifEtudiant: "Tarif étudiant",
    // Le tableau reconnaît ces deux mots dans le document de la page pour les
    // changer en coche ou en tiret : ils doivent être ceux de sa langue.
    oui: "Oui",
    non: "Non",

    etudiant: {
      photoSeulement: "Envoyez une photo : JPEG ou PNG.",
      imageIlisible: "Cette image n'a pas pu être lue.",
      bornes: (forfaits: string[], mois: number) =>
        `${forfaits.length > 0 ? `Sur ${liste(forfaits, "et")}` : "Sur les forfaits d'entrée de gamme"}, au tarif mensuel, pendant ${mois} mois. Elle ne se cumule pas avec le paiement à l'année : c'est l'un ou l'autre.`,
      ecoleManquante: "Indiquez votre école ou votre université.",
      carteManquante: "Joignez une photo de votre carte d'étudiant.",
      envoiEchoue: "La demande n'a pas pu être envoyée.",
      enAttente:
        "Nous examinons votre demande. Vous recevrez un e-mail avec la décision, puis la remise s'appliquera quand vous souscrirez.",
      refusee: (motif: string | null) =>
        `Votre demande n'a pas été retenue${motif ? ` : ${motif}` : "."} Vous pouvez en envoyer une nouvelle.`,
      expiree: (fin: string | null, mois: number) =>
        `Votre tarif étudiant a pris fin${fin ? ` le ${fin}` : ""} et vos abonnements sont repassés au plein tarif. Envoyez une carte à jour pour le prolonger de ${mois} mois.`,
      acceptee: (fin: string) => `Accordé jusqu'au ${fin}. Nous vous demanderons alors une carte à jour.`,
      annuler: "Annuler",
      refaire: "Refaire une demande",
      renouveler: "Renouveler le tarif étudiant",
      seConnecter: "Se connecter pour demander",
      pastilleAttente: "Demande en attente",
      tarifEtudiant: "Tarif étudiant",
      ecole: "Votre école ou université",
      ecoleExemple: "HES-SO Valais-Wallis, informatique de gestion",
      ajout: "Quelque chose à ajouter ? (facultatif)",
      ajoutExemple: "Adresse universitaire, année d'études, numéro de matricule…",
      photo: "Photo de votre carte d'étudiant",
      photoNote:
        "Le nom et l'année doivent être lisibles. Seuls les administrateurs la voient, et elle est effacée dès que la demande est tranchée.",
      lecture: "Lecture…",
      changerPhoto: "Changer la photo",
      choisirPhoto: "Choisir une photo",
      carteJointe: "Carte d'étudiant jointe",
      retirer: "Retirer",
      envoi: "Envoi…",
      envoyer: "Envoyer la demande",
    },
  },
  {
    metaTitre: "Pricing",
    metaDescription: "PinAI plans and what they cost. The free account needs no credit card.",

    erreurSouscription: "The subscription failed.",
    serveurMuet: "The server didn't respond.",
    parAn: (montant, pct) => `${montant} a year${pct ? ` · −${pct}%` : ""}`,
    ouAnnuel: (prix) => `or ${prix} paid yearly`,

    volume: "Volume",
    reference: "Baseline",
    ordinateurPinbot: "PinBot computer",
    heuresMois: (h) => `${h} h / month`,
    sansOrdinateur: "No computer",

    forfaitActuel: "Your current plan",
    creerCompte: "Create a free account",
    choisir: (nom) => `Choose ${nom}`,
    sAbonner: (nom) => `Subscribe to ${nom}`,
    passerA: (nom) => `Switch to ${nom}`,
    redirection: "Redirecting…",
    nousEcrire: "Contact us",

    remiseAffichee: (pct) =>
      `Monthly prices with the ${pct}% student discount, on the plans that offer it. Other plans stay at full price.`,
    aucunForfait: "No plans published yet.",

    periodicite: "Billing period",
    mensuel: "Monthly",
    annuel: "Yearly",
    remisePct: (pct) => `−${pct}%`,

    critere: "Feature",
    prix: "Price",
    prixAnnee: "Price, paid yearly",
    parMois: (prix) => `${prix} / month`,
    volumeUsage: "Usage volume",
    images: "Image generation",
    comprise: "Included",
    ordinateurDePinbot: "PinBot computer",
    tarifEtudiant: "Student price",
    oui: "Yes",
    non: "No",

    etudiant: {
      photoSeulement: "Send a photo: JPEG or PNG.",
      imageIlisible: "This image couldn't be read.",
      bornes: (forfaits, mois) =>
        `${forfaits.length > 0 ? `On ${liste(forfaits, "and")}` : "On the entry-level plans"}, with monthly billing, for ${mois} months. It doesn't combine with yearly billing: you choose one or the other.`,
      ecoleManquante: "Enter your school or university.",
      carteManquante: "Attach a photo of your student card.",
      envoiEchoue: "The request couldn't be sent.",
      enAttente:
        "We're reviewing your request. You'll get an email with the decision, and the discount then applies when you subscribe.",
      refusee: (motif) => `Your request was declined${motif ? `: ${motif}` : "."} You can send a new one.`,
      expiree: (fin, mois) =>
        `Your student price ended${fin ? ` on ${fin}` : ""} and your subscriptions are back at full price. Send an up-to-date card to extend it by ${mois} months.`,
      acceptee: (fin) => `Granted until ${fin}. We'll ask you for an up-to-date card then.`,
      annuler: "Cancel",
      refaire: "Send a new request",
      renouveler: "Renew the student price",
      seConnecter: "Log in to apply",
      pastilleAttente: "Request pending",
      tarifEtudiant: "Student price",
      ecole: "Your school or university",
      ecoleExemple: "HES-SO Valais-Wallis, business IT",
      ajout: "Anything to add? (optional)",
      ajoutExemple: "University email, year of study, student number…",
      photo: "Photo of your student card",
      photoNote:
        "Your name and the year must be readable. Only administrators can see it, and it's deleted as soon as your request is decided.",
      lecture: "Reading…",
      changerPhoto: "Change photo",
      choisirPhoto: "Choose a photo",
      carteJointe: "Attached student card",
      retirer: "Remove",
      envoi: "Sending…",
      envoyer: "Send the request",
    },
  },
);
