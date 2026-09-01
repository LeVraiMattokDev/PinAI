import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listMemories } from "@/lib/memory";
import { prisma } from "@/lib/prisma";
import { ParametresView } from "@/components/views/ParametresView";

export const metadata: Metadata = { title: "Paramètres" };

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "long",
});

export default async function ParametresPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/parametres");
  const userId = session.user.id;

  const [memories, settings] = await Promise.all([
    listMemories(userId),
    prisma.userSettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
    }),
  ]);

  return (
    <ParametresView
      user={{
        name: session.user.name ?? null,
        email: session.user.email ?? "",
      }}
      memories={memories.map((m) => ({
        id: m.id,
        content: m.content,
        source: m.source,
        meta:
          m.source === "AI"
            ? `Ajouté par PinAI · ${dayFormat.format(m.createdAt)}`
            : `Ajouté par vous · ${dayFormat.format(m.createdAt)}`,
      }))}
      isAdmin={session.user.role === "ADMIN"}
      memoryEnabled={settings.memoryEnabled}
      historyEnabled={settings.historyEnabled}
    />
  );
}
