import QRCode from "qrcode";
import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { chiffrerSecret, dechiffrerSecret } from "@/lib/totp";
import {
  empreinteCodeSecours,
  nouveauSecret,
  nouveauxCodesSecours,
  uriOtpauth,
  utiliserCodeSecours,
  verifierCode,
} from "@/lib/totp-rules";

const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("preparer") }),
  z.object({ action: z.literal("activer"), code: z.string().max(20) }),
  z.object({ action: z.literal("desactiver"), code: z.string().max(20) }),
]);

const refus = (message: string, statut = 400) => Response.json({ error: message }, { status: statut });

/**
 * Activer ou retirer la double authentification de son compte.
 *
 * Trois temps : préparer (un secret neuf et son QR code, pas encore exigé),
 * activer (le premier code prouve que l'application est bien réglée, et les
 * codes de secours sont donnés une seule fois), désactiver (un code reste
 * nécessaire : une session volée ne doit pas suffire à retirer la protection).
 */
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return refus("Non connecté.", 401);

  const verdict = rateLimit(`2fa:${userId}`, 10, 10 * 60 * 1000);
  if (!verdict.ok) return tooManyRequests(verdict, "Trop d'essais. Patientez quelques minutes.");

  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refus("Requête invalide.");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, passwordHash: true, totpSecret: true, totpActif: true, totpDernierPas: true, totpCodesSecours: true },
  });
  if (!user) return refus("Compte introuvable.", 404);

  // Sans mot de passe, on se connecte par Google : c'est la double
  // authentification du compte Google qui protège cette porte-là.
  if (!user.passwordHash) {
    return refus("Vous vous connectez avec Google : activez la double authentification de votre compte Google.");
  }

  const d = parsed.data;
  if (d.action === "preparer") {
    if (user.totpActif) return refus("La double authentification est déjà active.");
    const secret = nouveauSecret();
    await prisma.user.update({ where: { id: userId }, data: { totpSecret: chiffrerSecret(secret), totpDernierPas: null } });
    const uri = uriOtpauth(secret, user.email);
    const qr = await QRCode.toString(uri, { type: "svg", margin: 1, color: { dark: "#131312", light: "#ECEBE8" } });
    return Response.json({
      qr: `data:image/svg+xml;base64,${Buffer.from(qr).toString("base64")}`,
      secret: secret.match(/.{1,4}/g)?.join(" ") ?? secret,
      uri,
    });
  }

  if (!user.totpSecret) return refus("Commencez par afficher le QR code.");
  const secret = dechiffrerSecret(user.totpSecret);

  if (d.action === "activer") {
    if (user.totpActif) return refus("La double authentification est déjà active.");
    const v = verifierCode(secret, d.code, Date.now(), null);
    if (!v.ok) return refus("Ce code ne correspond pas. Vérifiez l'heure de votre téléphone et réessayez.");
    const codes = nouveauxCodesSecours();
    await prisma.user.update({
      where: { id: userId },
      data: { totpActif: true, totpDernierPas: v.pas, totpCodesSecours: codes.map(empreinteCodeSecours) },
    });
    return Response.json({ codes });
  }

  if (!user.totpActif) return refus("La double authentification n'est pas active.");
  const parCode = verifierCode(secret, d.code, Date.now(), user.totpDernierPas);
  const parSecours = parCode.ok ? null : utiliserCodeSecours(user.totpCodesSecours, d.code);
  if (!parCode.ok && !parSecours) return refus("Ce code ne correspond pas.");
  await prisma.user.update({
    where: { id: userId },
    data: { totpActif: false, totpSecret: null, totpDernierPas: null, totpCodesSecours: [] },
  });
  return Response.json({ ok: true });
}
