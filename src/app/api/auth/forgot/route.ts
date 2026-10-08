import { z } from "zod";
import { mailEnabled, sendPasswordReset } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { issueToken } from "@/lib/tokens";
import { textesServeur } from "@/lib/langue";
import { T_AUTH_API } from "@/lib/textes/auth-api";

const schema = z.object({ email: z.string().trim().email() });

/**
 * Demande de réinitialisation.
 *
 * La réponse est identique que l'adresse existe ou non : sinon, cette route
 * devient un moyen de savoir qui a un compte chez nous.
 */
export async function POST(request: Request) {
  const t = await textesServeur(T_AUTH_API);
  const ip = clientIp(request);
  const verdict = rateLimit(`forgot:${ip}`, 5, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, t.tropDeDemandes);
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: t.adresseInvalide }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (user?.passwordHash && !user.blocked) {
    const token = await issueToken(user.id, "PASSWORD_RESET");
    await sendPasswordReset(email, token);
  }

  return Response.json({
    ok: true,
    // Sert uniquement à afficher un avertissement honnête en développement.
    mailConfigured: mailEnabled,
  });
}
