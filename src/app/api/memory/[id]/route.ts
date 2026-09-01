import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { deleteMemory, updateMemory } from "@/lib/memory";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  content: z.string().trim().min(3).max(240),
});

export async function PATCH(request: Request, { params }: Params) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Note invalide." }, { status: 400 });
  }

  const { id } = await params;
  const ok = await updateMemory(userId, id, parsed.data.content);
  if (!ok) return Response.json({ error: "Note introuvable." }, { status: 404 });

  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const { id } = await params;
  const ok = await deleteMemory(userId, id);
  if (!ok) return Response.json({ error: "Note introuvable." }, { status: 404 });

  return Response.json({ ok: true });
}
