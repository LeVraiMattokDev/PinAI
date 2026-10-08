import "server-only";

import nodemailer from "nodemailer";

import { appUrl } from "@/lib/app-url";
import { modelesEmail } from "@/lib/cms/emails";
import { dateLongue, horodatage } from "@/lib/dates";
import type { Langue } from "@/lib/langue-rules";
import { prisma } from "@/lib/prisma";
import { nombreEnv, texteEnv } from "@/lib/env";
import { EMAIL_PIED, EMAILS_EN, GABARIT, remplacer } from "@/lib/modeles-email";
import { lienDesinscription } from "@/lib/desinscription";
import { journal } from "@/lib/journal";

/**
 * Envoi d'e-mails transactionnels via SMTP2GO.
 *
 * Rien n'est envoyé si le SMTP n'est pas configuré : les fonctions se
 * contentent alors de journaliser. L'application reste utilisable sans
 * e-mail, seules la vérification d'adresse et la réinitialisation de mot de
 * passe deviennent indisponibles.
 */

const HOST = texteEnv("SMTP_HOST") ?? "mail.smtp2go.com";
const PORT = nombreEnv("SMTP_PORT", 2525);
const USER = texteEnv("SMTP_USER");
const PASS = texteEnv("SMTP_PASSWORD");
const FROM = texteEnv("SMTP_FROM") ?? "PinAI <noreply@pinstudio.ch>";

export const mailEnabled = Boolean(USER && PASS);

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!mailEnabled) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: HOST,
      port: PORT,
      // 465 impose TLS d'emblée ; 2525 et 587 passent par STARTTLS.
      secure: PORT === 465,
      auth: { user: USER, pass: PASS },
    });
  }
  return transporter;
}

type Mail = {
  to: string;
  subject: string;
  heading: string;
  body: string[];
  cta?: { label: string; href: string };
  /** Lien de désinscription, sur les annonces uniquement. */
  desinscription?: string;
  /** Ligne sous le cadre. Réglée depuis la console. */
  pied?: string;
  langue?: Langue;
};

/**
 * La langue du destinataire, lue sur son compte : un e-mail part hors de
 * toute visite, sans cookie à consulter. Une adresse sans compte (une
 * invitation) reçoit le français, langue par défaut du site.
 */
async function langueDe(email: string): Promise<Langue> {
  const compte = await prisma.user.findUnique({ where: { email }, select: { langue: true } }).catch(() => null);
  return compte?.langue === "en" ? "en" : "fr";
}

/** Les modèles dans la langue voulue : la console n'édite que le français. */
async function modeles(langue: Langue) {
  return langue === "en" ? EMAILS_EN : modelesEmail();
}

/**
 * Les couleurs de Graphite, recopiées et non importées de `theme.ts` : un
 * e-mail ne lit ni variables CSS ni fichier, et ces valeurs doivent rester
 * celles qui ont été envoyées. Le gabarit gardait la palette beige d'avant
 * le passage à Graphite.
 */
const E = {
  fond: "#131312",
  carte: "#1C1C1B",
  filet: "#2E2E2C",
  encre: "#ECEBE8",
  attenue: "#A3A19C",
  discret: "#8F8D88",
} as const;

/** Gabarit sobre, assorti à l'identité PinAI, lisible même sans styles. */
function render({
  heading,
  body,
  cta,
  desinscription,
  pied,
  langue = "fr",
}: Omit<Mail, "to" | "subject">) {
  const g = GABARIT[langue];
  const paragraphs = body
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${E.encre}">${p}</p>`,
    )
    .join("");

  const button = cta
    ? `<p style="margin:24px 0 0"><a href="${cta.href}" style="display:inline-block;padding:12px 22px;background:${E.encre};color:${E.carte};border-radius:999px;font-weight:600;text-decoration:none">${cta.label}</a></p>
       <p style="margin:18px 0 0;font-size:12.5px;color:${E.discret};word-break:break-all">${g.lienSecours}<br><a href="${cta.href}" style="color:${E.attenue}">${cta.href}</a></p>`
    : "";

  // `color-scheme` : sans lui, certains clients en mode clair « corrigent »
  // un fond sombre en l'éclaircissant, et le texte clair devient illisible.
  // Les couleurs sont aussi posées en attributs `bgcolor`, que lisent les
  // clients qui ignorent le CSS.
  return `<!doctype html><html lang="${langue}"><head><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head><body bgcolor="${E.fond}" style="margin:0;padding:24px;background:${E.fond};color:${E.encre};font-family:system-ui,-apple-system,'Segoe UI',sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${E.carte}" style="max-width:520px;margin:0 auto;background:${E.carte};border:1px solid ${E.filet};border-radius:16px">
    <tr><td style="padding:28px 30px">
      <p style="margin:0 0 22px"><img src="${appUrl()}/icone-192.png" width="28" height="28" alt="" style="vertical-align:middle;border-radius:7px"> <span style="vertical-align:middle;font-size:18px;font-weight:600;color:${E.encre}">PinAI</span></p>
      <h1 style="margin:0 0 16px;font-size:22px;font-weight:600;line-height:1.3;color:${E.encre}">${heading}</h1>
      ${paragraphs}${button}
    </td></tr>
  </table>
  <p style="max-width:520px;margin:16px auto 0;font-size:12px;color:${E.discret};text-align:center">${pied ?? EMAIL_PIED}${
    desinscription
      ? `<br><a href="${desinscription}" style="color:${E.discret}">${g.desinscription}</a>`
      : ""
  }</p>
</body></html>`;
}

async function send(mail: Mail) {
  const t = getTransporter();
  if (!t) {
    // Le lien porte un jeton qui suffit à prendre le compte. Hors
    // développement, il n'a rien à faire dans un fichier de log — que
    // `scripts/sauvegarde.sh` recopie par ailleurs sur le NAS.
    if (process.env.NODE_ENV === "production") {
      // En production, un SMTP absent n'est pas un détail de confort :
      // plus personne ne confirme son adresse ni ne retrouve son mot de
      // passe. Le niveau ERREUR déclenche l'alerte, et c'est voulu.
      journal.erreur(
        `SMTP non configuré : e-mail « ${mail.subject} » non envoyé`,
      );
      return false;
    }
    journal.avert(
      `SMTP non configuré, e-mail « ${mail.subject} » non envoyé à ${mail.to}`,
      mail.cta ? `lien qui aurait été envoyé : ${mail.cta.href}` : undefined,
    );
    return false;
  }
  try {
    await t.sendMail({
      from: FROM,
      to: mail.to,
      subject: mail.subject,
      html: render(mail),
      text: [
        mail.heading,
        "",
        ...mail.body,
        mail.cta?.href ?? "",
        mail.desinscription
          ? `
Ne plus recevoir ces annonces : ${mail.desinscription}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    return true;
  } catch (error) {
    journal.erreur("Envoi d'e-mail impossible", error);
    return false;
  }
}

export async function sendPasswordReset(to: string, token: string) {
  const langue = await langueDe(to);
  const { motDePasse, pied } = await modeles(langue);
  return send({
    to,
    subject: motDePasse.sujet,
    heading: motDePasse.titre,
    body: motDePasse.corps,
    cta: {
      label: motDePasse.bouton,
      href: `${appUrl()}/reinitialiser?token=${token}`,
    },
    pied,
    langue,
  });
}

export async function sendEmailVerification(to: string, token: string) {
  const langue = await langueDe(to);
  const { verification, pied } = await modeles(langue);
  return send({
    to,
    subject: verification.sujet,
    heading: verification.titre,
    body: verification.corps,
    cta: {
      label: verification.bouton,
      href: `${appUrl()}/verifier?token=${token}`,
    },
    pied,
    langue,
  });
}

/** Invitation d'équipe transactionnelle. Le secret ne vit que dans le lien
 * envoyé ; la base ne conserve que son empreinte. */
export async function sendOrganizationInvitation(
  to: string,
  invitation: { organizationName: string; acceptUrl: string },
) {
  const langue = await langueDe(to);
  const g = GABARIT[langue];
  return send({
    to,
    subject: g.invitationSujet(invitation.organizationName),
    heading: g.invitationTitre(invitation.organizationName),
    body: g.invitationCorps,
    cta: { label: g.invitationBouton, href: invitation.acceptUrl },
    langue,
  });
}

/**
 * Prévient qu'un appareil inconnu vient d'ouvrir le compte.
 *
 * Le message ne demande rien et ne pousse à rien : dans neuf cas sur dix,
 * c'est l'intéressé qui vient de changer de téléphone. Il dit ce qui s'est
 * passé, et où aller si ce n'était pas lui.
 *
 * Les mentions du texte — l'appareil, la date, l'adresse — sont remplies
 * ici. Une adresse inconnue fait disparaître la mention plutôt que d'écrire
 * un trou dans la phrase.
 */
export async function sendNouvelleConnexion(
  to: string,
  appareil: { label: string; ip: string | null; quand: Date },
) {
  const langue = await langueDe(to);
  const { connexion, pied } = await modeles(langue);
  const valeurs = {
    appareil: appareil.label,
    date: horodatage(appareil.quand, langue),
    adresse: appareil.ip,
  };

  return send({
    to,
    subject: remplacer(connexion.sujet, valeurs),
    heading: remplacer(connexion.titre, valeurs),
    body: connexion.corps.map((p) => remplacer(p, valeurs)),
    cta: { label: connexion.bouton, href: `${appUrl()}/parametres` },
    pied,
    langue,
  });
}

/**
 * Annonce la décision prise sur une demande de tarif étudiant.
 *
 * Une décision que personne n'apprend ne vaut rien : le demandeur ne saurait
 * pas qu'il peut souscrire, ou attendrait un examen déjà fait.
 */
export async function sendDecisionEtudiante(
  to: string,
  decision: { accepte: boolean; motif: string | null; fin: Date | null },
) {
  const langue = await langueDe(to);
  const tous = await modeles(langue);
  const modele = decision.accepte ? tous.etudiantOui : tous.etudiantNon;

  return send({
    to,
    subject: modele.sujet,
    heading: modele.titre,
    // L'échéance est annoncée dès l'acceptation : quelqu'un qui apprend la
    // date en même temps que la remise n'a rien à découvrir un an plus tard.
    body: modele.corps.map((p) =>
      remplacer(p, {
        motif: decision.motif,
        fin: decision.fin ? dateLongue(decision.fin, langue) : null,
      }),
    ),
    cta: { label: modele.bouton, href: `${appUrl()}/tarifs` },
    pied: tous.pied,
    langue,
  });
}

/**
 * Annonce envoyée à une liste de comptes.
 *
 * Les envois sont séquentiels et non parallèles : un relais SMTP coupe la
 * connexion quand on lui ouvre trop de canaux d'un coup, et une annonce n'a
 * aucune raison d'être pressée. Un destinataire en échec n'interrompt pas les
 * suivants ; on rend le compte de ce qui est parti.
 */
export async function envoyerAnnonce(
  destinataires: { id: string; email: string }[],
  contenu: {
    subject: string;
    heading: string;
    body: string[];
    cta?: { label: string; href: string };
  },
): Promise<{ envoyes: number; echecs: number }> {
  let envoyes = 0;
  let echecs = 0;

  for (const d of destinataires) {
    const ok = await send({
      to: d.email,
      ...contenu,
      desinscription: lienDesinscription(d.id),
    });
    if (ok) envoyes++;
    else echecs++;
  }

  return { envoyes, echecs };
}
