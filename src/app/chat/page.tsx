import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listMemories } from "@/lib/memory";
import { prisma } from "@/lib/prisma";
import { ChatView } from "@/components/views/ChatView";

export const metadata: Metadata = { title: "Conversation" };

/**
 * Quota mensuel de repli, quand le compte n'a pas encore de forfait. Un
 * forfait avec `messageQuota` à 0 signifie « illimité ».
 */
const FALLBACK_QUOTA = Number(process.env.MONTHLY_MESSAGE_QUOTA ?? 1500);

const dayFormat = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "long",
});
const timeFormat = new Intl.DateTimeFormat("fr-CH", {
  hour: "2-digit",
  minute: "2-digit",
});

function relativeDate(date: Date): string {
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return `Aujourd'hui · ${timeFormat.format(date)}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Hier";

  return dayFormat.format(date);
}

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/chat");
  const userId = session.user.id;

  const { c: requestedId } = await searchParams;

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [conversations, active, memories, settings, used, account] =
    await Promise.all([
    prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true },
    }),
    requestedId
      ? prisma.conversation.findFirst({
          where: { id: requestedId, userId },
          include: { messages: { orderBy: { createdAt: "asc" } } },
        })
      : null,
    listMemories(userId),
    prisma.userSettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
    }),
    prisma.message.count({
      where: {
        role: "USER",
        createdAt: { gte: startOfMonth },
        conversation: { userId },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { plan: { select: { name: true, messageQuota: true } } },
    }),
  ]);

  // Un identifiant inconnu (conversation supprimée, lien périmé) renvoie sur
  // une conversation vierge plutôt que sur une erreur.
  if (requestedId && !active) redirect("/chat");

  const nextMonth = new Date(startOfMonth);
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  return (
    <ChatView
      user={{
        name: session.user.name ?? null,
        email: session.user.email ?? "",
      }}
      conversations={conversations.map((conv) => ({
        id: conv.id,
        title: conv.title,
        date: relativeDate(conv.updatedAt),
      }))}
      activeId={active?.id ?? null}
      activeTitle={active?.title ?? "Nouvelle conversation"}
      activeDate={active ? relativeDate(active.updatedAt) : ""}
      messages={
        active?.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          images: m.images,
          reasoning: m.reasoning,
          deepThink: m.deepThink,
        })) ?? []
      }
      memories={memories.map((m) => ({
        id: m.id,
        content: m.content,
        source: m.source,
        meta:
          m.source === "AI"
            ? `Ajouté par PinAI · ${dayFormat.format(m.createdAt)}`
            : `Ajouté par vous · ${dayFormat.format(m.createdAt)}`,
      }))}
      memoryEnabled={settings.memoryEnabled}
      quota={{
        used,
        limit: account?.plan?.messageQuota ?? FALLBACK_QUOTA,
        planName: account?.plan?.name ?? null,
        renewal: dayFormat.format(nextMonth),
      }}
    />
  );
}
