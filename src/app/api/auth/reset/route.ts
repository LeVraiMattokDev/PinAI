import bcrypt from "bcryptjs";
import { z } from "zod";
import { fermerLesAutres } from "@/lib/appareils";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { consumeToken } from "@/lib/tokens";
import { textesServeur } from "@/lib/langue";
import { T_AUTH_API } from "@/lib/textes/auth-api";

const schema = z.object({
  token: z.string().min(10).max(200),
  password: z.string().min(8).max(200),
});

export async function POST(request: Request) {
  const t = await textesServeur(T_AUTH_API);
  const verdict = rateLimit(`reset:${clientIp(request)}`, 10, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, t.tropDeTentatives);
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const champ = parsed.error.issues[0]?.path[0];
    return Response.json(
      { error: champ === "password" ? t.motDePasseCourt : t.requeteInvalide },
      { status: 400 }
    );
  }

  const userId = await consumeToken(parsed.data.token, "PASSWORD_RESET");
  if (!userId) {
    return Response.json(
      { error: t.lienExpireRedemander },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(parsed.data.password, 12) },
  });

  // Changer son mot de passe vaut preuve de contrôle de la boîte : on en
  // profite pour marquer l'adresse comme vérifiée.
  await prisma.userSettings.upsert({
    where: { userId },
    create: { userId, emailVerified: true },
    update: { emailVerified: true },
  });

  // Une réinitialisation est le geste par lequel on reprend la main sur un
  // compte que l'on croit compromis. Les sessions sont des jetons signés :
  // sans cette fermeture, celle de l'attaquant survivrait au changement de
  // mot de passe et le contrôle ne servirait qu'à rassurer. `null` comme
  // appareil à garder n'en épargne aucun.
  await fermerLesAutres(userId, null);

  return Response.json({ ok: true });
}
