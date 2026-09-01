import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { consumeToken } from "@/lib/tokens";

const schema = z.object({
  token: z.string().min(10).max(200),
  password: z
    .string()
    .min(8, "Le mot de passe doit faire au moins 8 caractères.")
    .max(200),
});

export async function POST(request: Request) {
  const verdict = rateLimit(`reset:${clientIp(request)}`, 10, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, "Trop de tentatives. Réessayez plus tard.");
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Requête invalide." },
      { status: 400 }
    );
  }

  const userId = await consumeToken(parsed.data.token, "PASSWORD_RESET");
  if (!userId) {
    return Response.json(
      { error: "Ce lien est invalide ou a expiré. Demandez-en un nouveau." },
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

  return Response.json({ ok: true });
}
