import { z } from "zod";
import { API_SCOPES, createApiKey, validScopes } from "@/lib/api-keys";
import { currentUserId } from "@/lib/auth";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { auditOrganization } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_API_CONSOLE } from "@/lib/textes/api-console";

/** `pour_pincode` active le suivi des tâches PinCode. Toutes les clés
 * consomment les crédits prépayés, quelle que soit cette destination. */
const schema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(API_SCOPES)).min(1).max(API_SCOPES.length),
  pour_pincode: z.boolean().optional().default(false),
});

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).nonConnecte }, { status: 401 });
  const keys = await prisma.apiKey.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, prefix: true, scopes: true, usageSource: true, createdAt: true, lastUsedAt: true, revokedAt: true } });
  return Response.json({ keys });
}

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).nonConnecte }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !validScopes(parsed.data?.scopes)) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).cleInvalide }, { status: 400 });
  const entitlement = await resolveUserEntitlement(userId);
  if (!entitlement.plan || entitlement.plan.priceMonthlyCents <= 0) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).forfaitPayant }, { status: 403 });
  const { record, secret } = await createApiKey(userId, parsed.data.name, parsed.data.scopes, parsed.data.pour_pincode ? "PINCODE" : "API");
  if (entitlement.organizationId) await auditOrganization(entitlement.organizationId, userId, "api_key.created", { type: "api_key", id: record.id });
  return Response.json({ key: { ...record, secret } }, { status: 201 });
}
