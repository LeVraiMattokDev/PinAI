import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const settings = await prisma.userSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
  return Response.json({ settings });
}

const patchSchema = z.object({
  memoryEnabled: z.boolean().optional(),
  historyEnabled: z.boolean().optional(),
  quotaWarn80: z.boolean().optional(),
  quotaWarn95: z.boolean().optional(),
  emailNews: z.boolean().optional(),
  locale: z.string().trim().min(2).max(8).optional(),
});

export async function PATCH(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  const settings = await prisma.userSettings.upsert({
    where: { userId },
    create: { userId, ...parsed.data },
    update: parsed.data,
  });
  return Response.json({ settings });
}
