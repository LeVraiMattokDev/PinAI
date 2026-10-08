import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listMemories } from "@/lib/memory";
import { prisma } from "@/lib/prisma";
import { quotaFor } from "@/lib/usage";
import { assistantParDefaut, availablePersonas } from "@/lib/personas";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { ChatView } from "@/components/views/ChatView";
import { FUSEAU } from "@/lib/dates";
import { langue } from "@/lib/langue";
import { localeIntl } from "@/lib/langue-rules";
import { T_CHAT } from "@/lib/textes/chat";

// `absolute` court-circuite le gabarit « %s · PinAI » du layout : l'onglet
// de l'application porte le nom du produit, rien d'autre.
export const metadata: Metadata = { title: { absolute: "PinAI" } };

/**
 * Bornes de ce que la page charge d'un coup.
 *
 * Les deux requêtes n'en avaient aucune : la barre latérale recevait la
 * totalité des conversations, et le fil ouvert la totalité de ses messages —
 * colonnes `images` (data URL en base64) et `documents` (texte extrait des
 * pièces jointes) comprises. Le tout est sérialisé en props vers `ChatView`,
 * qui est un composant client : ça part donc aussi dans la charge utile RSC.
 * Un fil un peu long avec quelques images, et c'étaient des dizaines de Mo
 * transférés à chaque ouverture de /chat — chez l'utilisateur, pas chez nous.
 *
 * L'index `@@index([userId, updatedAt(sort: Desc)])` sert déjà la liste.
 */
const CONVERSATIONS_AFFICHEES = 50;
/** Même borne que l'historique envoyé au modèle (`HISTORY_LIMIT`), en plus large. */
const MESSAGES_AFFICHES = 100;

/** Les formats de date de la page, dans la locale de la requête. */
function formats(locale: string) {
  return {
    jour: new Intl.DateTimeFormat(locale, { timeZone: FUSEAU, day: "numeric", month: "long" }),
    heure: new Intl.DateTimeFormat(locale, { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit" }),
  };
}

/** Le jour civil dans le fuseau affiché, sous la forme « 2026-09-02 ». */
const jourCivil = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSEAU,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function relativeDate(
  date: Date,
  t: (typeof T_CHAT)["fr"],
  fmt: ReturnType<typeof formats>,
): string {
  // La comparaison se fait dans le fuseau affiché, pas dans celui de la
  // machine : sur un serveur en UTC, un message de 23 h passait pour être
  // arrivé « hier ».
  const jour = jourCivil.format(date);
  const maintenant = new Date();
  if (jour === jourCivil.format(maintenant)) {
    return t.aujourdhui(fmt.heure.format(date));
  }

  const veille = new Date(maintenant.getTime() - 24 * 60 * 60 * 1000);
  if (jour === jourCivil.format(veille)) return t.hier;

  return fmt.jour.format(date);
}

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; q?: string }>;
}) {
  const { c: requestedId, q } = await searchParams;
  // La demande tapée sur l'accueil doit survivre au détour par la connexion.
  const brouillon = q?.trim().slice(0, 4000) || undefined;

  const session = await auth();
  if (!session?.user?.id) {
    redirect(
      `/connexion?next=${encodeURIComponent(
        brouillon ? `/chat?q=${encodeURIComponent(brouillon)}` : "/chat"
      )}`
    );
  }
  const userId = session.user.id;
  const lang = await langue();
  const t = T_CHAT[lang];
  const fmt = formats(localeIntl(lang));
  const dayFormat = fmt.jour;

  const [conversations, active, memories, settings, quota, entitlement] =
    await Promise.all([
    prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: CONVERSATIONS_AFFICHEES,
      select: { id: true, title: true, updatedAt: true },
    }),
    requestedId
      ? prisma.conversation.findFirst({
          where: { id: requestedId, userId },
          include: {
            messages: {
              // On prend les plus récents, donc en ordre décroissant, puis on
              // rétablit l'ordre de lecture juste après. Même motif que
              // `src/app/api/chat/route.ts` pour l'historique du modèle.
              orderBy: { createdAt: "desc" },
              take: MESSAGES_AFFICHES,
              include: { persona: { select: { name: true } } },
            },
          },
        })
      : null,
    listMemories(userId),
    prisma.userSettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
    }),
    quotaFor(userId),
    resolveUserEntitlement(userId),
  ]);

  // Les messages sont arrivés du plus récent au plus ancien pour que `take`
  // retienne la fin du fil : on les remet dans l'ordre de lecture.
  active?.messages.reverse();

  const [personas, personaParDefaut] = await Promise.all([
    availablePersonas(entitlement.planId, { langue: lang }),
    assistantParDefaut(entitlement.planId),
  ]);

  // Historique désactivé : on purge ce qui dépasse trente jours. Fait ici
  // plutôt que par une tâche planifiée, pour ne dépendre d'aucun ordonnanceur.
  if (!settings.historyEnabled) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    await prisma.conversation.deleteMany({
      where: { userId, updatedAt: { lt: cutoff } },
    });
  }

  // Un identifiant inconnu (conversation supprimée, lien périmé) renvoie sur
  // une conversation vierge plutôt que sur une erreur.
  if (requestedId && !active) redirect("/chat");

  return (
    <ChatView
      user={{
        name: session.user.name ?? null,
        email: session.user.email ?? "",
      }}
      conversations={conversations.map((conv) => ({
        id: conv.id,
        title: conv.title,
        date: relativeDate(conv.updatedAt, t, fmt),
      }))}
      activeId={active?.id ?? null}
      activeTitle={active?.title ?? t.nouvelleConversation}
      activeDate={active ? relativeDate(active.updatedAt, t, fmt) : ""}
      brouillon={active ? undefined : brouillon}
      messages={
        active?.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          images: m.images,
          // Le nom de l'assistant qui a écrit la réponse. Absent pour les
          // messages antérieurs à cette information, et pour un assistant
          // supprimé depuis.
          assistant: m.persona?.name ?? null,
          // On ne renvoie que le nom : le texte extrait pèse lourd, et il ne
          // sert qu'au modèle.
          documents: Array.isArray(m.documents)
            ? (m.documents as { nom?: string; tronque?: boolean }[])
                .filter((d) => typeof d?.nom === "string")
                .map((d) => ({ nom: d.nom as string, tronque: d.tronque }))
            : [],
          sources: Array.isArray(m.sources)
            ? (m.sources as { name?: unknown; page?: unknown }[])
                .filter((source) => typeof source?.name === "string")
                .map((source) => ({
                  name: source.name as string,
                  page: typeof source.page === "number" ? source.page : null,
                }))
            : [],
        })) ?? []
      }
      memories={memories.map((m) => ({
        id: m.id,
        content: m.content,
        source: m.source,
        meta:
          m.source === "AI"
            ? t.ajouteParPinAI(dayFormat.format(m.createdAt))
            : t.ajouteParVous(dayFormat.format(m.createdAt)),
      }))}
      isAdmin={session.user.role === "ADMIN"}
      personas={personas}
      activePersonaId={active?.personaId ?? null}
      personaParDefaut={personaParDefaut}
      memoryEnabled={settings.memoryEnabled}
      quotaAlerts={{
        at80: settings.quotaWarn80,
        at95: settings.quotaWarn95,
      }}
      quota={{
        percent: quota.percent,
        unlimited: quota.unlimited,
        exceeded: quota.exceeded,
        planName: quota.planName,
        renewal: dayFormat.format(quota.resetAt),
      }}
    />
  );
}
