import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { mailEnabled, sendEmailVerification } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { consumeToken, issueToken } from "@/lib/tokens";
import { textesServeur } from "@/lib/langue";
import { T_AUTH_API } from "@/lib/textes/auth-api";

/** Confirme une adresse à partir du jeton reçu par e-mail. */
export async function POST(request: Request) {
  const t = await textesServeur(T_AUTH_API);
  const verdict = rateLimit(`verify:${clientIp(request)}`, 20, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, t.tropDeTentatives);
  }

  const parsed = z
    .object({ token: z.string().min(10).max(200) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: t.lienInvalide }, { status: 400 });
  }

  const userId = await consumeToken(parsed.data.token, "EMAIL_VERIFICATION");
  if (!userId) {
    return Response.json(
      { error: t.lienExpire },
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
  const t = await textesServeur(T_AUTH_API);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.nonConnecte }, { status: 401 });

  const verdict = rateLimit(`verify-resend:${userId}`, 3, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, t.lienDejaEnvoye);
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return Response.json({ error: t.compteIntrouvable }, { status: 404 });

  const token = await issueToken(userId, "EMAIL_VERIFICATION");
  const sent = await sendEmailVerification(user.email, token);

  return Response.json({ ok: true, sent, mailConfigured: mailEnabled });
}
