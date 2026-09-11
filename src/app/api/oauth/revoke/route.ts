import { revokeOAuthToken } from "@/lib/oauth";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

export async function POST(request: Request) {
  const limited = rateLimit(`oauth-revoke:${clientIp(request)}`, 60, 60_000);
  if (!limited.ok) return tooManyRequests(limited, "Trop de demandes de déconnexion.");
  const form = await request.formData();
  const token = String(form.get("token") ?? "");
  if (token) await revokeOAuthToken(token);
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
