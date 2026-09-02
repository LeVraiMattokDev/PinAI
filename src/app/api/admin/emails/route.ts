import { z } from "zod";

import { requireAdmin } from "@/lib/admin";
import { appUrl } from "@/lib/app-url";
import { envoyerAnnonce, mailEnabled } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { filtreAnnonce } from "@/lib/admin/annonces";

/**
 * Annonces par e-mail.
 *
 * GET rend l'historique des envois et le nombre de destinataires par audience,
 * pour qu'on sache combien de personnes on s'apprête à écrire avant de le
 * faire. POST envoie.
 *
 * Deux règles qui ne se négocient pas :
 * - une annonce ne part qu'aux comptes qui les acceptent encore ;
 * - chaque message porte son lien de désinscription, exigé par la LCD.
 */

const schema = z.object({
  subject: z.string().trim().min(3).max(160),
  heading: z.string().trim().min(3).max(160),
  /** Un paragraphe par ligne. */
  body: z.string().trim().min(3).max(8_000),
  ctaLabel: z.string().trim().max(60).nullable().optional(),
  ctaHref: z.string().trim().max(400).nullable().optional(),
  audience: z.enum(["TOUS", "ABONNES", "SANS_ABONNEMENT", "FORFAIT"]),
  planId: z.string().trim().min(1).nullable().optional(),
});

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  if (!mailEnabled) {
    return Response.json(
      { error: "L'envoi d'e-mails n'est pas configuré sur ce serveur." },
      { status: 503 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Annonce invalide." },
      { status: 400 },
    );
  }

  const { subject, heading, body, audience } = parsed.data;
  const planId = parsed.data.planId ?? null;
  if (audience === "FORFAIT" && !planId) {
    return Response.json(
      { error: "Choisissez le forfait visé." },
      { status: 400 },
    );
  }

  // Un lien d'annonce ne sort pas du site : sans cette borne, la console
  // deviendrait un moyen d'envoyer n'importe quel lien depuis notre domaine.
  const ctaLabel = parsed.data.ctaLabel?.trim() || null;
  let ctaHref = parsed.data.ctaHref?.trim() || null;
  if (ctaHref) {
    const base = appUrl();
    if (ctaHref.startsWith("/")) ctaHref = `${base}${ctaHref}`;
    if (!ctaHref.startsWith(`${base}/`) && ctaHref !== base) {
      return Response.json(
        { error: `Le lien doit rester sur ${base}.` },
        { status: 400 },
      );
    }
  }

  const destinataires = await prisma.user.findMany({
    where: filtreAnnonce(audience, planId),
    select: { id: true, email: true },
  });

  const paragraphes = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const { envoyes, echecs } = await envoyerAnnonce(destinataires, {
    subject,
    heading,
    body: paragraphes,
    ...(ctaLabel && ctaHref ? { cta: { label: ctaLabel, href: ctaHref } } : {}),
  });

  await prisma.emailCampaign.create({
    data: {
      subject,
      heading,
      body,
      ctaLabel,
      ctaHref,
      audience,
      planId: audience === "FORFAIT" ? planId : null,
      sent: envoyes,
      skipped: echecs,
      sentById: guard.adminId,
    },
  });

  return Response.json({ envoyes, echecs, destinataires: destinataires.length });
}
