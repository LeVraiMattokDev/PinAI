import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { mailEnabled, sendEmailVerification } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { consumeToken, issueToken } from "@/lib/tokens";

/** Confirme une adresse à partir du jeton reçu par e-mail. */
export async function POST(request: Request) {
  const verdict = rateLimit(`verify:${clientIp(request)}`, 20, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, "Trop de tentatives. Réessayez plus tard.");
  }

  const parsed = z
    .object({ token: z.string().min(10).max(200) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Lien invalide." }, { status: 400 });
  }

  const userId = await consumeToken(parsed.data.token, "EMAIL_VERIFICATION");
  if (!userId) {
    return Response.json(
      { error: "Ce lien est invalide ou a expiré." },
      { status: 400 }
    );
  }

  await prisma.userSettings.upsert({
    where: { userId },
    create: { userId, emailVerified: true },
    update: { emailVerified: true },
  });

  return Response.json({ ok: true });
}

/** Renvoie un lien de confirmation à l'utilisateur connecté. */
export async function PUT() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const verdict = rateLimit(`verify-resend:${userId}`, 3, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(
      verdict,
      "Un lien vient d'être envoyé. Regardez vos courriers indésirables avant d'en redemander un."
    );
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return Response.json({ error: "Compte introuvable." }, { status: 404 });

  const token = await issueToken(userId, "EMAIL_VERIFICATION");
  const sent = await sendEmailVerification(user.email, token);

  return Response.json({ ok: true, sent, mailConfigured: mailEnabled });
}
