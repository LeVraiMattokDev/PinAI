import bcrypt from "bcryptjs";
import { z } from "zod";
import { sendEmailVerification } from "@/lib/mail";
import { idDuForfaitGratuit } from "@/lib/admin/forfait-gratuit";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { issueToken } from "@/lib/tokens";
import { journal } from "@/lib/journal";
import { captchaValide } from "@/lib/captcha";
import { langue, textesServeur } from "@/lib/langue";
import { T_AUTH_API } from "@/lib/textes/auth-api";

const schema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email(),
  password: z.string().min(8).max(200),
});

/** Création d'un compte e-mail + mot de passe. */
export async function POST(request: Request) {
  const t = await textesServeur(T_AUTH_API);
  // Cinq comptes par heure et par adresse IP : de quoi créer un compte pour
  // soi et sa famille, pas de quoi en fabriquer mille.
  const verdict = rateLimit(`register:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, t.tropDeComptes);
  }

  const corps = await request.json().catch(() => null);
  if (!captchaValide(corps?.captcha)) {
    return Response.json(
      { error: t.captchaEchoue, code: "CAPTCHA" },
      { status: 400 }
    );
  }

  const parsed = schema.safeParse(corps);
  if (!parsed.success) {
    const champ = parsed.error.issues[0]?.path[0];
    const error = champ === "password" ? t.motDePasseCourt : champ === "email" ? t.adresseInvalide : t.requeteInvalide;
    return Response.json({ error }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return Response.json(
      { error: t.compteExistant },
      { status: 409 }
    );
  }

  const user = await prisma.user.create({
    data: {
      email,
      name: parsed.data.name ?? null,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      // La langue de la visite d'inscription : l'e-mail de confirmation, qui
      // part juste après, la lit sur le compte.
      langue: await langue(),
      // Tout le monde commence sur le forfait gratuit, quand il en existe un.
      planId: await idDuForfaitGratuit(),
    },
    select: { id: true, email: true },
  });

  await prisma.userSettings.create({ data: { userId: user.id } });

  // Lien de confirmation. Un échec d'envoi ne doit pas empêcher l'inscription :
  // l'adresse reste non vérifiée et un nouveau lien peut être demandé.
  try {
    const token = await issueToken(user.id, "EMAIL_VERIFICATION");
    await sendEmailVerification(user.email, token);
  } catch (error) {
    journal.erreur("Envoi du lien de confirmation impossible", error);
  }

  return Response.json({ ok: true, id: user.id }, { status: 201 });
}
