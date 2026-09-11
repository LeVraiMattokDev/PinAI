import { bearerKey } from "@/lib/api-key-rules";
import { authenticateOAuthAccessToken } from "@/lib/oauth";
import { prisma } from "@/lib/prisma";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

export async function GET(request: Request) {
  const principal = await authenticateOAuthAccessToken(bearerKey(request));
  if (!principal || !principal.scopes.includes("profile.read")) return Response.json({ error: "Accès refusé." }, { status: 401 });
  const limited = rateLimit(`oauth-userinfo:${principal.id}`, 60, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes pour cet accès.");
  const user = await prisma.user.findUnique({ where: { id: principal.userId }, select: { id: true, name: true, email: true } });
  if (!user) return Response.json({ error: "Compte introuvable." }, { status: 404 });
  return Response.json({ sub: user.id, name: user.name, email: user.email }, { headers: { "Cache-Control": "no-store" } });
}
