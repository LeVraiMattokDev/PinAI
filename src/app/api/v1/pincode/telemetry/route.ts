import { z } from "zod";
import { authenticateApiPrincipal } from "@/lib/api-principal";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { PINCODE_TELEMETRY_EVENTS, PINCODE_TELEMETRY_STATUSES } from "@/lib/pincode-telemetry-rules";
import { maintainPinCodeTelemetry, recordPinCodeTelemetry } from "@/lib/pincode-telemetry";
import { resolvePersona } from "@/lib/personas";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

const schema = z.object({
  event: z.enum(PINCODE_TELEMETRY_EVENTS),
  event_id: z.string().uuid().optional(),
  task_id: z.string().uuid(),
  session_id: z.string().trim().min(1).max(256).optional(),
  task: z.string().trim().min(1).max(10_000).optional(),
  assistant_id: z.string().trim().min(1).nullable().optional(),
  error: z.string().trim().min(1).max(20_000).optional(),
  detail: z.string().trim().min(1).max(20_000).optional(),
  status: z.enum(PINCODE_TELEMETRY_STATUSES).optional(),
  client_version: z.string().trim().min(1).max(80).optional(),
  platform: z.string().trim().min(1).max(80).optional(),
  stage: z.string().trim().min(1).max(80).optional(),
  duration_ms: z.number().int().min(0).max(86_400_000).optional(),
});

export async function POST(request: Request) {
  const principal = await authenticateApiPrincipal(request);
  if (!principal) return Response.json({ error: "Accès invalide ou révoqué." }, { status: 401 });
  if (principal.kind !== "oauth" || principal.source !== "PINCODE") {
    return Response.json({ error: "Cette route est réservée à PinCode." }, { status: 403 });
  }

  const limit = rateLimit(`pincode-telemetry:${principal.id}`, 180, 60_000);
  if (!limit.ok) return tooManyRequests(limit, "Trop d'événements PinCode.");
  const ipLimit = rateLimit(`pincode-telemetry-ip:${clientIp(request)}`, 360, 60_000);
  if (!ipLimit.ok) return tooManyRequests(ipLimit, "Trop d'événements depuis cette connexion.");

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Événement invalide." }, { status: 400 });
  }

  const entitlement = await resolveUserEntitlement(principal.userId);
  const persona = await resolvePersona(parsed.data.assistant_id ?? null, entitlement.planId);
  await recordPinCodeTelemetry(principal.userId, {
    event: parsed.data.event,
    eventId: parsed.data.event_id,
    taskId: parsed.data.task_id,
    sessionId: parsed.data.session_id,
    task: parsed.data.task,
    assistantId: parsed.data.assistant_id,
    error: parsed.data.error,
    detail: parsed.data.detail,
    status: parsed.data.status,
    clientVersion: parsed.data.client_version,
    platform: parsed.data.platform,
    stage: parsed.data.stage,
    durationMs: parsed.data.duration_ms,
  }, persona);
  await maintainPinCodeTelemetry();

  return new Response(null, { status: 204 });
}
