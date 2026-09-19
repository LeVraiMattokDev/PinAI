"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Answer } from "@/components/chat/Answer";
import { AlerteQuota } from "@/components/chat/AlerteQuota";
import { HButton, HLink } from "@/components/ui/interactive";
import { compresserImage } from "@/lib/image-navigateur";
import { LogoMark } from "@/components/ui/Logo";
import { c, f, line } from "@/lib/theme";

/**
 * Écran de conversation, porté depuis PinAI Chat.dc.html et branché sur l'API.
 *
 * La génération et la lecture d'images passent par l'API conversation. Le
 * compteur d'images vient du serveur : le navigateur l'affiche pour guider,
 * mais ne décide jamais de l'autorisation finale.
 */

export type ChatConversation = {
  id: string;
  title: string;
  date: string;
  /** Le passage qui a répondu à la recherche. Nul hors recherche. */
  extrait?: string | null;
};

export type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  images: string[];
  /** Assistant qui a écrit la réponse. Nul pour les messages de l'utilisateur. */
  assistant?: string | null;
  /** Documents joints au message, réduits à ce qui s'affiche. */
  documents?: { nom: string; tronque?: boolean }[];
  /** Références d'équipe qui ont réellement nourri cette réponse. */
  sources?: { name: string; page: number | null }[];
};

export type ChatMemory = {
  id: string;
  content: string;
  source: "AI" | "USER";
  meta: string;
};

type Props = {
  user: { name: string | null; email: string };
  conversations: ChatConversation[];
  activeId: string | null;
  activeTitle: string;
  activeDate: string;
  messages: ChatMessage[];
  memories: ChatMemory[];
  memoryEnabled: boolean;
  /**
   * Consommation de la semaine. On n'expose jamais de nombre de tokens :
   * un pourcentage, et l'information « c'est atteint ».
   */
  quota: {
    percent: number;
    unlimited: boolean;
    exceeded: boolean;
    planName: string | null;
    renewal: string;
  };
  /** Images incluses dans le cycle courant. Zéro signifie qu'aucune image n'est incluse. */
  imageQuota: {
    limit: number;
    used: number;
    remaining: number;
    exceeded: boolean;
  };
  /** Seuils dont l'utilisateur veut être averti, réglés dans ses paramètres. */
  quotaAlerts: { at80: boolean; at95: boolean };
  isAdmin: boolean;
  /** Assistants proposés à ce compte. Le modèle sous-jacent n'y figure pas. */
  personas: { id: string; name: string; tagline: string | null; supportsWebSearch?: boolean }[];
  /** Assistant du fil ouvert. Un fil garde le sien. */
  activePersonaId: string | null;
  /**
   * Assistant sur lequel ouvrir une conversation neuve.
   *
   * Calculé par le serveur — défaut du forfait, puis défaut de l'installation.
   * Le navigateur ne peut pas le déduire : du catalogue, il ne voit qu'un nom
   * et une ligne d'explication, jamais les forfaits autorisés ni le drapeau
   * « par défaut ».
   */
  personaParDefaut: string | null;
};

const MAX_IMAGES = 2;

/**
 * Ce que la boîte de dialogue laisse choisir.
 *
 * Les extensions d'images sont écrites en toutes lettres à côté du joker
 * `image/*` : mélanger un joker MIME et des extensions fait que certaines
 * boîtes de dialogue n'honorent plus que les secondes, et les images
 * disparaissent alors de la liste sans que rien ne l'explique.
 */
const ACCEPTE = [
  "image/*",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".pdf",
  ".docx",
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".log",
].join(",");
/** Au-delà, la question se perd dans les pièces jointes. */
const MAX_DOCUMENTS = 3;

/** Trombone, dessiné pour rester lisible à seize pixels. */
function Trombone() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={15}
      height={15}
      fill="none"
      stroke={c.ink}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ flex: "none" }}
    >
      <path d="M20 11 11.5 19.5a4.6 4.6 0 0 1-6.5-6.5L13.5 4.5a3 3 0 0 1 4.3 4.3L9.4 17.2a1.5 1.5 0 0 1-2.1-2.1L15 7.4" />
    </svg>
  );
}
/** Taille acceptée en entrée ; la compression ramène bien en dessous. */
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

type StreamEvent =
  | { type: "meta"; conversationId: string; questionId: string }
  | { type: "text"; value: string }
  | { type: "saved"; messageId: string; images?: string[]; sources?: { name: string; page: number | null }[] }
  | {
      type: "done";
      conversationId: string;
      title: string | null;
      memoryAdded: number;
      /** Consommation de la semaine après cette réponse. Nul si illimité. */
      quotaPercent: number | null;
    }
  | { type: "error"; message: string };

/** Lit le flux NDJSON de /api/chat et rend chaque événement. */
async function readStream(
  payload: unknown,
  onEvent: (event: StreamEvent) => void,
  signal: AbortSignal
) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const detail = await res.json().catch(() => null);
    throw new Error(detail?.error ?? `PinAI a renvoyé une erreur ${res.status}.`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let cut: number;
    while ((cut = buffer.indexOf("\n")) !== -1) {
      const raw = buffer.slice(0, cut).trim();
      buffer = buffer.slice(cut + 1);
      if (!raw) continue;
      try {
        onEvent(JSON.parse(raw) as StreamEvent);
      } catch {
        // Ligne tronquée : elle sera complétée au tour suivant.
      }
    }
  }
}

/** Ce que renvoie /api/conversations quand on lui passe une recherche. */
type ConversationTrouvee = {
  id: string;
  title: string;
  updatedAt: string;
  extrait: string | null;
};

const jourCourt = new Intl.DateTimeFormat("fr-CH", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/**
 * Date d'un résultat de recherche.
 *
 * La liste ordinaire dit « Aujourd'hui » ou « Hier », calculé par le serveur.
 * Un résultat de recherche remonte souvent loin : la date entière y est plus
 * utile qu'une distance au présent.
 */
function dateCourte(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : jourCourt.format(d);
}

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?").concat(parts[1]?.[0] ?? "").toUpperCase();
}

function dureeThinking(secondes: number) {
  if (secondes < 60) return `${secondes}s`;
  return `${Math.floor(secondes / 60)} min ${secondes % 60}s`;
}

export function ChatView(props: Props) {
  const router = useRouter();

  const [convId, setConvId] = useState<string | null>(props.activeId);
  const [messages, setMessages] = useState<ChatMessage[]>(props.messages);
  const [draft, setDraft] = useState("");
  // Sous 860 px la barre latérale se retire hors de l'écran : à 360 px elle
  // ne laissait qu'une centaine de pixels à la conversation, soit un ou deux
  // mots par ligne.
  const [tiroirOuvert, setTiroirOuvert] = useState(false);
  // Vrai pendant qu'un fichier survole la zone de saisie.
  const [survol, setSurvol] = useState(false);
  // Documents déjà lus par le serveur : on garde leur texte pour l'envoi, et
  // leur nom pour l'affichage.
  const [documents, setDocuments] = useState<
    { nom: string; texte: string; tronque: boolean; octets: number }[]
  >([]);
  const [lecture, setLecture] = useState(0);
  const [listeAssistants, setListeAssistants] = useState(false);
  const [listeEffort, setListeEffort] = useState(false);
  const [optionsComposeurOuvertes, setOptionsComposeurOuvertes] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [imageGeneration, setImageGeneration] = useState(false);
  // Réglage de session, visible dans le composeur. Rien n'est enregistré : la
  // préférence de l'assistant reprend le relais après un rechargement ou si
  // l'utilisateur choisit de nouveau l'option vide.
  const [effort, setEffort] = useState<"low" | "medium" | "high" | "">("");
  // Le choix n'est possible qu'au premier message : ensuite le fil garde son
  // assistant, pour ne pas changer d'interlocuteur en cours de route.
  const [personaId, setPersonaId] = useState<string | null>(
    props.activePersonaId ?? props.personaParDefaut ?? props.personas[0]?.id ?? null
  );
  const [attachments, setAttachments] = useState<
    { name: string; dataUrl: string }[]
  >([]);

  const [pending, setPending] = useState<{
    text: string;
  } | null>(null);
  /** Moment où l'on a demandé une réponse, pour rendre l'attente lisible. */
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(
    null,
  );
  const [thinkingSeconds, setThinkingSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Recherche dans la barre latérale. `resultats` à null : on affiche la
  // liste ordinaire, celle que le serveur a rendue.
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState<ChatConversation[] | null>(null);
  const [chercheEnCours, setChercheEnCours] = useState(false);
  // Question en cours de correction : son identifiant et le texte retouché.
  const [edition, setEdition] = useState<{ id: string; texte: string } | null>(
    null
  );

  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryOn, setMemoryOn] = useState(props.memoryEnabled);
  const [memories, setMemories] = useState(props.memories);
  const [newMemory, setNewMemory] = useState("");

  const fileInput = useRef<HTMLInputElement>(null);
  const feedEnd = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  // Changement de conversation depuis la barre latérale ou l'URL : on rejoue
  // l'état renvoyé par le serveur. Ajustement pendant le rendu plutôt que dans
  // un effet, comme le recommande React pour recaler un état sur une prop.
  //
  // Deux garde-fous : on ne réagit qu'au *changement* de `props.activeId`, et
  // seulement s'il désigne un autre fil que celui affiché. Sans cela, la
  // conversation créée en cours de route (identifiant reçu avant que l'URL ne
  // soit mise à jour) effacerait la réponse en train d'arriver.
  const [syncedId, setSyncedId] = useState<string | null>(props.activeId);
  if (props.activeId !== syncedId) {
    setSyncedId(props.activeId);
    if (props.activeId !== convId) {
      setConvId(props.activeId);
      setMessages(props.messages);
      setPending(null);
      setError(null);
      setPersonaId(props.activePersonaId ?? props.personaParDefaut ?? props.personas[0]?.id ?? null);
    }
  }

  const [syncedMemories, setSyncedMemories] = useState(props.memories);
  if (props.memories !== syncedMemories) {
    setSyncedMemories(props.memories);
    setMemories(props.memories);
  }

  useEffect(() => {
    feedEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  useEffect(() => {
    if (generationStartedAt === null) return;
    const update = () =>
      setThinkingSeconds(Math.floor((Date.now() - generationStartedAt) / 1000));
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [generationStartedAt]);

  useEffect(() => () => abort.current?.abort(), []);

  // ─── Recherche dans les conversations ──────────────────────────────────
  // La recherche part au serveur : elle regarde aussi le contenu des
  // messages, que le navigateur n'a pas. Une frappe n'envoie pas une requête
  // — on attend un quart de seconde de silence, et la requête précédente est
  // abandonnée, sinon deux réponses reviennent dans le désordre.
  useEffect(() => {
    const q = recherche.trim();
    // Une recherche trop courte ramènerait la moitié des conversations. Le
    // retour à la liste ordinaire se fait à la frappe, pas ici : React
    // n'aime pas qu'un effet change l'état sans être passé par un événement.
    if (q.length < 2) return;

    const controleur = new AbortController();
    const minuteur = setTimeout(async () => {
      setChercheEnCours(true);
      try {
        const res = await fetch(
          `/api/conversations?q=${encodeURIComponent(q)}`,
          { signal: controleur.signal }
        );
        if (!res.ok) return;
        const lu = await res.json();
        setResultats(
          (lu.conversations as ConversationTrouvee[]).map((conv) => ({
            id: conv.id,
            title: conv.title,
            date: dateCourte(conv.updatedAt),
            extrait: conv.extrait,
          }))
        );
      } catch {
        // Requête abandonnée ou réseau coupé : la liste précédente reste.
      } finally {
        setChercheEnCours(false);
      }
    }, 250);

    return () => {
      clearTimeout(minuteur);
      controleur.abort();
    };
  }, [recherche]);

  const busy = pending !== null;
  const supportsWebSearch = props.personas.find((persona) => persona.id === personaId)?.supportsWebSearch ?? true;
  const listeConversations = resultats ?? props.conversations;
  // Le serveur est l'autorité. Pendant une génération le composeur est
  // verrouillé, puis l'événement « done » rafraîchit ce nombre depuis la base.
  const imagesRemaining = props.imageQuota.remaining;
  const imageQuotaExceeded = props.imageQuota.exceeded;

  // ─── Envoi d'un message ────────────────────────────────────────────────

  /**
   * Envoie une charge à /api/chat et rend la réponse au fil de l'eau.
   *
   * Trois gestes y passent : envoyer une question, refaire une réponse,
   * corriger une question déjà posée. Ils ne diffèrent que par ce qu'ils
   * mettent dans la charge — le reste, le flux, les erreurs, ce qu'on garde
   * quand la connexion lâche, leur est commun.
   */
  async function flux(charge: Record<string, unknown>) {
    setError(null);
    setPending({ text: "" });
    setThinkingSeconds(0);
    setGenerationStartedAt(() => Date.now());

    const controller = new AbortController();
    abort.current = controller;
    let createdId = convId;

    try {
      await readStream(
        charge,
        (event) => {
          switch (event.type) {
            case "meta":
              createdId = event.conversationId;
              setConvId(event.conversationId);
              // La question porte enfin son identifiant de base : sans lui,
              // on ne pourrait ni la corriger ni refaire sa réponse avant
              // d'avoir rechargé la page.
              setMessages((prev) =>
                prev.map((m, i) =>
                  i === prev.length - 1 &&
                  m.role === "USER" &&
                  m.id.startsWith("local-")
                    ? { ...m, id: event.questionId }
                    : m
                )
              );
              break;
            case "text":
              setPending((p) =>
                p ? { ...p, text: p.text + event.value } : p
              );
              break;
            case "saved":
              setPending((p) => {
                if (p) {
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: event.messageId,
                      role: "ASSISTANT",
                      content: p.text,
                      images: event.images ?? [],
                      sources: event.sources ?? [],
                    },
                  ]);
                }
                return null;
              });
              break;
            case "done":
              verifierSeuil(event.quotaPercent);
              // Remet la barre latérale, le titre et le quota à jour.
              if (createdId && createdId !== props.activeId) {
                router.replace(`/chat?c=${createdId}`, { scroll: false });
              } else {
                router.refresh();
              }
              break;
            case "error":
              setError(event.message);
              break;
          }
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(
          err instanceof Error ? err.message : "PinAI n'a pas pu répondre."
        );
      }
    } finally {
      // Si le flux s'est interrompu avant « saved », on conserve tout de même
      // ce qui a été reçu.
      setPending((p) => {
        if (p && p.text.trim()) {
          setMessages((prev) => [
            ...prev,
            {
              id: `partial-${Date.now()}`,
              role: "ASSISTANT",
              content: p.text,
              images: [],
            },
          ]);
        }
        return null;
      });
      abort.current = null;
      setGenerationStartedAt(null);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy || props.quota.exceeded) return;
    if (imageGeneration && imageQuotaExceeded) {
      setError("Votre forfait ne comprend plus d'images pour ce cycle.");
      setImageGeneration(false);
      return;
    }

    const images = attachments.map((a) => a.dataUrl);
    const joints = documents.map((d) => ({
      nom: d.nom,
      texte: d.texte,
      tronque: d.tronque,
    }));

    setMessages((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        role: "USER",
        content: text,
        images,
        documents: documents.map((d) => ({ nom: d.nom, tronque: d.tronque })),
      },
    ]);
    setDraft("");
    setAttachments([]);
    setDocuments([]);

    await flux({
      conversationId: convId,
      personaId,
      ...(effort ? { effort } : {}),
      ...(webSearch && supportsWebSearch ? { webSearch: true } : {}),
      ...(imageGeneration ? { imageGeneration: true } : {}),
      content: text,
      images,
      documents: joints,
    });
  }

  /**
   * Refait la dernière réponse à partir de la même question.
   *
   * L'ancienne réponse disparaît, ici comme en base : garder les deux ferait
   * un fil où l'assistant répond deux fois, et la prochaine question ne
   * saurait plus à laquelle elle fait suite.
   */
  async function regenerer() {
    if (busy || props.quota.exceeded) return;

    const rang = messages.map((m) => m.role).lastIndexOf("USER");
    const question = messages[rang];
    // Un identifiant local : la question n'a pas encore été enregistrée, il
    // n'y a donc rien à rejouer côté serveur.
    if (!question || question.id.startsWith("local-")) return;

    setMessages(messages.slice(0, rang + 1));
    await flux({
      conversationId: convId,
      personaId,
      ...(effort ? { effort } : {}),
      content: question.content,
      reprise: question.id,
    });
  }

  /** Corrige une question déjà posée, et refait tout ce qui la suivait. */
  async function corriger(id: string, texte: string) {
    const propre = texte.trim();
    if (!propre || busy || props.quota.exceeded) return;

    const rang = messages.findIndex((m) => m.id === id);
    if (rang < 0 || id.startsWith("local-")) return;

    setEdition(null);
    setMessages(
      messages
        .slice(0, rang + 1)
        .map((m) => (m.id === id ? { ...m, content: propre } : m))
    );
    await flux({
      conversationId: convId,
      personaId,
      ...(effort ? { effort } : {}),
      content: propre,
      reprise: id,
    });
  }

  // ─── Pièces jointes ────────────────────────────────────────────────────

  /**
   * Fait lire un document par le serveur. L'extraction s'y passe : le
   * navigateur ne sait pas ouvrir un PDF, et le faire deux fois, une par
   * navigateur, ne mènerait nulle part.
   */
  async function lireDocument(file: File) {
    if (documents.length >= MAX_DOCUMENTS) {
      setError(`Trois documents au maximum par message.`);
      return;
    }
    setLecture((n) => n + 1);
    try {
      const corps = new FormData();
      corps.append("fichier", file);
      const res = await fetch("/api/files", { method: "POST", body: corps });
      const lu = await res.json().catch(() => null);
      if (!res.ok) {
        setError(lu?.error ?? `« ${file.name} » n'a pas pu être lu.`);
        return;
      }
      setDocuments((prev) =>
        prev.length >= MAX_DOCUMENTS
          ? prev
          : [
              ...prev,
              {
                nom: lu.nom,
                texte: lu.texte,
                tronque: Boolean(lu.tronque),
                octets: lu.octets ?? file.size,
              },
            ]
      );
    } catch {
      setError(`« ${file.name} » n'a pas pu être envoyé.`);
    } finally {
      setLecture((n) => n - 1);
    }
  }

  function onFiles(files: FileList | null) {
    if (!files) return;

    // Les documents partent au serveur, les images restent ici : seules ces
    // dernières sont envoyées telles quelles au modèle.
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) void lireDocument(file);
    }

    const room = MAX_IMAGES - attachments.length;
    const accepted = Array.from(files)
      .filter((file) => file.type.startsWith("image/"))
      .slice(0, Math.max(0, room));

    for (const file of accepted) {
      if (file.size > MAX_IMAGE_BYTES) {
        setError(`« ${file.name} » dépasse 12 Mo.`);
        continue;
      }
      void compresserImage(file)
        .then((dataUrl) =>
          setAttachments((prev) =>
            prev.length >= MAX_IMAGES
              ? prev
              : [...prev, { name: file.name, dataUrl }]
          )
        )
        .catch(() =>
          setError(
            /\.(heic|heif)$/i.test(file.name)
              ? `« ${file.name} » est au format HEIC, que le navigateur ne sait pas ouvrir. Exportez-la en JPEG depuis votre téléphone.`
              : `« ${file.name} » n'a pas pu être lu.`
          )
        );
    }
  }

  // ─── Conversations ─────────────────────────────────────────────────────

  /**
   * Ces sept fonctions annonçaient toutes leur succès sans jamais regarder la
   * réponse du serveur : le titre semblait changé, la note semblait supprimée,
   * et tout revenait au rechargement suivant. On vérifie `res.ok`, et les
   * mutations optimistes restaurent l'état précédent en cas d'échec.
   */
  async function renameConversation() {
    if (!convId) return;
    const title = window.prompt("Nouveau titre", props.activeTitle);
    if (!title?.trim()) return;
    setMenuOpen(false);
    try {
      const res = await fetch(`/api/conversations/${convId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() }),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch (cause) {
      console.error("chat: renommage", cause);
      setError(
        "Cette conversation n'a pas pu être renommée. Réessayez dans un instant.",
      );
    }
  }

  async function deleteConversation() {
    if (!convId) return;
    if (!window.confirm("Supprimer définitivement cette conversation ?")) return;
    setMenuOpen(false);
    try {
      const res = await fetch(`/api/conversations/${convId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(String(res.status));
      router.push("/chat");
    } catch (cause) {
      console.error("chat: suppression conversation", cause);
      setError(
        "Cette conversation n'a pas pu être supprimée. Réessayez dans un instant.",
      );
    }
  }

  // ─── Mémoire ───────────────────────────────────────────────────────────

  async function toggleMemory() {
    const next = !memoryOn;
    const precedent = memoryOn;
    setMemoryOn(next);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryEnabled: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch (cause) {
      console.error("chat: bascule mémoire", cause);
      setMemoryOn(precedent);
      setError(
        "La mémoire n'a pas pu être modifiée. Réessayez dans un instant.",
      );
    }
  }

  async function addMemory() {
    const content = newMemory.trim();
    if (content.length < 3) return;
    setNewMemory("");
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch (cause) {
      console.error("chat: ajout mémoire", cause);
      // On rend sa saisie à l'utilisateur : le champ a déjà été vidé.
      setNewMemory(content);
      setError("Cette note n'a pas pu être ajoutée. Réessayez dans un instant.");
    }
  }

  async function saveMemory(id: string, content: string) {
    const precedent = memories;
    setMemories((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, content, source: "USER", meta: "Modifié par vous" }
          : m
      )
    );
    try {
      const res = await fetch(`/api/memory/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch (cause) {
      console.error("chat: modification mémoire", cause);
      setMemories(precedent);
      setError(
        "Cette note n'a pas pu être modifiée. Réessayez dans un instant.",
      );
    }
  }

  async function removeMemory(id: string) {
    const precedent = memories;
    setMemories((prev) => prev.filter((m) => m.id !== id));
    try {
      const res = await fetch(`/api/memory/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch (cause) {
      console.error("chat: suppression mémoire", cause);
      setMemories(precedent);
      setError(
        "Cette note n'a pas pu être supprimée. Réessayez dans un instant.",
      );
    }
  }

  async function clearMemory() {
    if (!window.confirm("Effacer tout ce que PinAI retient de vous ?")) return;
    const precedent = memories;
    setMemories([]);
    try {
      const res = await fetch("/api/memory", { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      router.refresh();
    } catch (cause) {
      console.error("chat: effacement mémoire", cause);
      setMemories(precedent);
      setError("La mémoire n'a pas pu être effacée. Réessayez dans un instant.");
    }
  }

  const unlimited = props.quota.unlimited;
  const quotaPct = props.quota.percent;

  const [alerteQuota, setAlerteQuota] = useState<80 | 95 | null>(null);
  const seuilsVus = useRef<Set<number>>(new Set());

  /**
   * Avertit au franchissement d'un seuil, une fois par seuil et par semaine.
   *
   * L'appel se fait à la fin d'une réponse, sur le pourcentage que le serveur
   * vient de recalculer : c'est là, et pas au chargement de la page, que le
   * seuil est franchi.
   *
   * Le stockage local garde la trace d'un rechargement à l'autre ; le Set prend
   * le relais quand le navigateur refuse d'écrire, sinon l'avertissement
   * reviendrait à chaque réponse.
   */
  function verifierSeuil(pourcentage: number | null) {
    if (pourcentage === null) return;
    const mois = new Date().toISOString().slice(0, 7);
    let aMontrer: 80 | 95 | null = null;

    for (const seuil of [80, 95] as const) {
      if (pourcentage < seuil || seuilsVus.current.has(seuil)) continue;
      const cle = `pinai:quota:${seuil}:${mois}`;
      try {
        if (window.localStorage.getItem(cle) === "1") {
          seuilsVus.current.add(seuil);
          continue;
        }
        window.localStorage.setItem(cle, "1");
      } catch {
        // Stockage indisponible : le Set suffit pour la session.
      }
      seuilsVus.current.add(seuil);
      const voulu = seuil === 95 ? props.quotaAlerts.at95 : props.quotaAlerts.at80;
      // 95 vient en second : c'est lui qui l'emporte si les deux tombent
      // dans la même réponse.
      if (voulu) aMontrer = seuil;
    }

    // À 100 % le composeur affiche déjà son bandeau ; une popup par-dessus ne
    // ferait que gêner.
    if (aMontrer !== null && pourcentage < 100) setAlerteQuota(aMontrer);
  }

  return (
    <div
      className="chat-scope"
      style={{
        display: "flex",
        // Pas de hauteur plancher : une fenêtre plus courte que le minimum
        // débordait sous le bas de l'écran, et `overflow: hidden` en coupait
        // le contenu sans laisser de quoi le faire défiler.
        height: "100vh",
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 15,
        lineHeight: 1.6,
        overflow: "hidden",
      }}
    >
      <aside
        className={`chat-tiroir${tiroirOuvert ? " ouvert" : ""}`}
        style={{
          overflowY: "auto",
          width: 290,
          flex: "none",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          padding: "20px 18px",
          background: c.sand,
          borderRight: `2px solid ${c.ink}`,
        }}
      >
        {/* La marque ramene au site public : c'est ce qu'on essaie partout
            ailleurs, et ici elle ne menait nulle part. */}
        <Link
          href="/"
          title="Retour au site"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: c.ink,
            width: "fit-content",
          }}
        >
          <LogoMark size={36} />
          <span
            style={{
              fontFamily: f.serif,
              fontSize: 22,
              letterSpacing: "-0.01em",
            }}
          >
            PinAI
          </span>
        </Link>

        <HButton
          onClick={() => router.push("/chat")}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            width: "100%",
            padding: "11px 14px",
            background: c.accentDeep,
            color: c.card,
            border: `2px solid ${c.ink}`,
            borderRadius: 11,
            boxShadow: `3px 3px 0 ${c.ink}`,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
          hover={{
            background: c.accentHover,
            transform: "translate(1px,1px)",
            boxShadow: `2px 2px 0 ${c.ink}`,
          }}
          active={{
            transform: "translate(3px,3px)",
            boxShadow: `0 0 0 ${c.ink}`,
          }}
        >
          <span style={{ fontSize: 17, lineHeight: 1 }}>+</span>
          Nouvelle conversation
        </HButton>

        <HButton
          onClick={() => setMemoryOpen(true)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            width: "100%",
            padding: "9px 12px",
            background: c.card,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 10,
            cursor: "pointer",
            fontSize: 14,
            color: c.ink,
            textAlign: "left",
          }}
          hover={{ background: c.blush }}
        >
          <span style={{ fontSize: 14 }}>✎</span>
          Mémoire
          <span
            style={{
              marginLeft: "auto",
              fontFamily: f.mono,
              fontSize: 11.5,
              padding: "1px 8px",
              background: c.blush,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 99,
            }}
          >
            {memories.length}
          </span>
        </HButton>

        <HLink
          href="/teams"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            width: "100%",
            padding: "9px 12px",
            background: c.blush,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            color: c.ink,
            textAlign: "left",
          }}
          hover={{ background: c.card }}
        >
          <span style={{ fontSize: 14 }}>◉</span>
          Mes équipes
        </HLink>

        {/* Les réglages n'étaient accessibles qu'en cliquant sur son propre
            nom, tout en bas : personne ne le devinait. Ils prennent leur place
            ici, nommés, à côté de la mémoire. Le nom du bas y mène toujours,
            pour qui avait pris l'habitude. */}
        <HLink
          href="/parametres"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            width: "100%",
            padding: "9px 12px",
            background: c.card,
            border: `1.5px solid ${c.ink}`,
            borderRadius: 10,
            fontSize: 14,
            color: c.ink,
            textAlign: "left",
          }}
          hover={{ background: c.blush }}
        >
          <span aria-hidden style={{ fontSize: 13 }}>⚙</span>
          Paramètres
        </HLink>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: c.faint,
              padding: "0 2px",
            }}
          >
            Conversations
          </div>

          <div style={{ position: "relative" }}>
            <input
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                if (e.target.value.trim().length < 2) {
                  setResultats(null);
                  setChercheEnCours(false);
                }
              }}
              placeholder="Rechercher…"
              aria-label="Rechercher dans les conversations"
              style={{
                width: "100%",
                padding: "7px 26px 7px 10px",
                background: c.card,
                border: `1.5px solid ${line(0.3)}`,
                borderRadius: 9,
                fontSize: 13,
                fontFamily: f.sans,
                color: c.ink,
              }}
            />
            {recherche ? (
              <button
                type="button"
                onClick={() => {
                  setRecherche("");
                  setResultats(null);
                  setChercheEnCours(false);
                }}
                aria-label="Effacer la recherche"
                style={{
                  position: "absolute",
                  right: 6,
                  top: "50%",
                  transform: "translateY(-50%)",
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  fontSize: 14,
                  lineHeight: 1,
                  color: c.faint,
                }}
              >
                ×
              </button>
            ) : null}
          </div>

          {listeConversations.length === 0 ? (
            <p style={{ margin: "4px 2px", fontSize: 13, color: c.faint }}>
              {resultats
                ? "Aucune conversation ne contient ces mots."
                : chercheEnCours
                  ? "Recherche…"
                  : "Aucune conversation pour l'instant."}
            </p>
          ) : null}
          {listeConversations.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => router.push(`/chat?c=${x.id}`)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 2,
                width: "100%",
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: 10,
                cursor: "pointer",
                fontSize: 14,
                background: x.id === convId ? c.blush : "transparent",
                border: `1.5px solid ${x.id === convId ? c.ink : "transparent"}`,
                color: c.ink,
              }}
            >
              <span
                style={{
                  fontWeight: x.id === convId ? 600 : 400,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "100%",
                }}
              >
                {x.title}
              </span>
              {x.extrait ? (
                <span
                  style={{
                    fontSize: 11.5,
                    color: c.muted,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    maxWidth: "100%",
                  }}
                >
                  {x.extrait}
                </span>
              ) : null}
              <span style={{ fontSize: 11.5, color: c.faint }}>{x.date}</span>
            </button>
          ))}
        </div>

        <div
          style={{ display: "flex", flexDirection: "column", gap: 5 }}
          title={
            unlimited
              ? "Sans limite"
              : `Remise à zéro le ${props.quota.renewal}`
          }
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 8,
              fontSize: 11,
              color: c.faint,
            }}
          >
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {props.quota.planName ?? "Usage de la semaine"}
            </span>
            <span style={{ fontFamily: f.mono, flex: "none" }}>
              {unlimited ? "illimité" : `${quotaPct} %`}
            </span>
          </div>
          {!unlimited ? (
            <div
              style={{
                height: 4,
                borderRadius: 99,
                background: c.clay,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${quotaPct}%`,
                  background: quotaPct >= 90 ? c.red : c.accent,
                }}
              />
            </div>
          ) : null}
          {props.quota.exceeded ? (
            <span style={{ fontSize: 11, color: c.red }}>
              Limite atteinte jusqu&apos;au {props.quota.renewal}
            </span>
          ) : null}
        </div>

        {/* Une seule rangée en bas : le compte à gauche, les deux sorties à
            droite. Empilés, ces trois éléments prenaient la place de quatre
            conversations pour trois liens. */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            paddingTop: 12,
            borderTop: `1.5px solid ${line(0.18)}`,
          }}
        >
          <Link
            href="/parametres"
            title="Paramètres du compte"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              flex: 1,
              minWidth: 0,
              color: c.ink,
            }}
          >
            <span
              style={{
                width: 28,
                minWidth: 28,
                height: 28,
                flex: "0 0 28px",
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: c.clay,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 999,
                overflow: "hidden",
                lineHeight: 1,
                fontSize: 11.5,
                fontWeight: 600,
              }}
            >
              {initials(props.user.name, props.user.email)}
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {props.user.name ?? props.user.email}
            </span>
          </Link>

          <Link
            href="/"
            title="Retour au site"
            aria-label="Retour au site"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 28,
              height: 28,
              flex: "none",
              border: `1.5px solid ${line(0.3)}`,
              borderRadius: 8,
              color: c.muted,
              fontSize: 13,
            }}
          >
            ←
          </Link>

          {props.isAdmin ? (
            <Link
              href="/admin"
              title="Console d'administration"
              aria-label="Console d'administration"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 28,
                height: 28,
                flex: "none",
                background: c.blush,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 8,
                color: c.ink,
                fontSize: 13,
              }}
            >
              ⚙
            </Link>
          ) : null}
        </div>
      </aside>

      {tiroirOuvert ? (
        <button
          type="button"
          className="chat-voile"
          aria-label="Fermer les conversations"
          onClick={() => setTiroirOuvert(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 39,
            background: "rgba(58,40,30,0.45)",
            border: "none",
            cursor: "pointer",
          }}
        />
      ) : null}

      <main
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header
          className="chat-entete"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "16px 28px",
            borderBottom: `2px solid ${c.ink}`,
            background: c.paper,
          }}
        >
          <button
            type="button"
            className="chat-bouton-tiroir"
            aria-label="Ouvrir les conversations"
            onClick={() => setTiroirOuvert(true)}
            style={{
              display: "none",
              width: 38,
              height: 38,
              flex: "none",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 10,
              cursor: "pointer",
            }}
          >
            <span style={{ width: 16, height: 2, background: c.ink, display: "block" }} />
            <span style={{ width: 16, height: 2, background: c.ink, display: "block" }} />
            <span style={{ width: 16, height: 2, background: c.ink, display: "block" }} />
          </button>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.25,
              minWidth: 0,
            }}
          >
            {/* Seul titre de niveau de l'écran : la conversation en est le
                sujet. Sans lui, /chat n'avait aucun h1 et la navigation par
                titres des lecteurs d'écran n'y trouvait rien. */}
            <h1
              style={{
                margin: 0,
                fontFamily: f.serif,
                fontSize: 20,
                fontWeight: 500,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {props.activeTitle}
            </h1>
            <span style={{ fontSize: 12, color: c.faint }}>
              {messages.length} message{messages.length > 1 ? "s" : ""}
              {props.activeDate ? ` · ${props.activeDate}` : ""}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              position: "relative",
            }}
          >
            <HButton
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Actions sur la conversation"
              disabled={!convId}
              style={{
                width: 34,
                height: 34,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: c.card,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 9,
                cursor: convId ? "pointer" : "not-allowed",
                opacity: convId ? 1 : 0.45,
                fontSize: 16,
                color: c.ink,
              }}
              hover={convId ? { background: c.blush } : undefined}
            >
              ⋯
            </HButton>
            {menuOpen && convId ? (
              <div
                style={{
                  position: "absolute",
                  top: 42,
                  right: 0,
                  zIndex: 10,
                  display: "flex",
                  flexDirection: "column",
                  minWidth: 180,
                  background: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 11,
                  boxShadow: `3px 3px 0 ${c.ink}`,
                  overflow: "hidden",
                }}
              >
                <HButton
                  onClick={renameConversation}
                  style={{
                    padding: "10px 14px",
                    textAlign: "left",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 14,
                    color: c.ink,
                  }}
                  hover={{ background: c.blush }}
                >
                  Renommer
                </HButton>
                <HButton
                  onClick={deleteConversation}
                  style={{
                    padding: "10px 14px",
                    textAlign: "left",
                    background: "transparent",
                    border: "none",
                    borderTop: `1.5px solid ${line(0.18)}`,
                    cursor: "pointer",
                    fontSize: 14,
                    color: c.red,
                  }}
                  hover={{ background: c.redBg }}
                >
                  Supprimer
                </HButton>
              </div>
            ) : null}
          </div>
        </header>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "34px 28px 12px",
          }}
        >
          <div
            style={{
              maxWidth: 760,
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: 26,
            }}
          >
            {messages.length === 0 && !pending ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 12,
                  padding: "60px 0",
                  textAlign: "center",
                }}
              >
                <LogoMark size={52} />
                <h2
                  style={{
                    margin: 0,
                    fontFamily: f.serif,
                    fontSize: 26,
                    fontWeight: 500,
                  }}
                >
                  Que puis-je faire pour vous ?
                </h2>
                <span style={{ fontSize: 14, color: c.faint }}>
                  Posez une question, collez un texte, joignez une image.
                </span>
              </div>
            ) : null}

            {messages.map((m, rang) =>
              m.role === "USER" ? (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 5,
                  }}
                >
                  <div
                    style={{
                      maxWidth: "80%",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      padding: "14px 17px",
                      background: c.blush,
                      border: `2px solid ${c.ink}`,
                      borderRadius: "16px 16px 5px 16px",
                    }}
                  >
                    {(m.documents ?? []).length > 0 ? (
                      <div
                        style={{ display: "flex", gap: 7, flexWrap: "wrap" }}
                      >
                        {(m.documents ?? []).map((d, k) => (
                          <PastilleDocument
                            key={`${d.nom}-${k}`}
                            nom={d.nom}
                            tronque={d.tronque}
                            discret
                          />
                        ))}
                      </div>
                    ) : null}
                    {m.images.map((src, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={i}
                        src={src}
                        alt="Image jointe"
                        style={{
                          maxHeight: 260,
                          width: "100%",
                          objectFit: "contain",
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: 10,
                          background: c.card,
                        }}
                      />
                    ))}
                    {edition?.id === m.id ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <textarea
                          value={edition.texte}
                          autoFocus
                          rows={Math.min(
                            10,
                            edition.texte.split("\n").length + 1
                          )}
                          onChange={(e) =>
                            setEdition({ id: m.id, texte: e.target.value })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Escape") setEdition(null);
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void corriger(m.id, edition.texte);
                            }
                          }}
                          style={{
                            width: "100%",
                            minWidth: 260,
                            resize: "vertical",
                            padding: "8px 10px",
                            background: c.card,
                            border: `1.5px solid ${c.ink}`,
                            borderRadius: 9,
                            fontFamily: f.sans,
                            fontSize: 15,
                            lineHeight: 1.5,
                            color: c.ink,
                          }}
                        />
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: 8,
                            fontSize: 13,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setEdition(null)}
                            style={{
                              padding: "5px 11px",
                              background: "transparent",
                              border: `1.5px solid ${line(0.35)}`,
                              borderRadius: 8,
                              cursor: "pointer",
                              color: c.muted,
                            }}
                          >
                            Annuler
                          </button>
                          <button
                            type="button"
                            onClick={() => void corriger(m.id, edition.texte)}
                            disabled={!edition.texte.trim()}
                            style={{
                              padding: "5px 11px",
                              background: c.accentDeep,
                              color: c.card,
                              border: `1.5px solid ${c.ink}`,
                              borderRadius: 8,
                              cursor: edition.texte.trim()
                                ? "pointer"
                                : "not-allowed",
                              opacity: edition.texte.trim() ? 1 : 0.5,
                              fontWeight: 600,
                            }}
                          >
                            Renvoyer
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          whiteSpace: "pre-wrap",
                          textWrap: "pretty",
                        }}
                      >
                        {m.content}
                      </p>
                    )}
                  </div>

                  {/* Corriger sa question plutôt que la reposer plus bas :
                      la suite du fil est refaite depuis ce point. */}
                  {!busy &&
                  edition?.id !== m.id &&
                  !m.id.startsWith("local-") ? (
                    <button
                      type="button"
                      onClick={() =>
                        setEdition({ id: m.id, texte: m.content })
                      }
                      title="Modifier cette question. Ce qui suit sera refait."
                      style={{
                        padding: 0,
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        fontSize: 12,
                        color: c.faint,
                      }}
                    >
                      Modifier
                    </button>
                  ) : null}
                </div>
              ) : (
                <div
                  key={m.id}
                  style={{ display: "flex", gap: 13, alignItems: "flex-start" }}
                >
                  <div style={{ marginTop: 2 }}>
                    <LogoMark size={32} />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                    }}
                  >
                    {m.images.map((src, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={i} src={src} alt="Image générée par PinAI" style={{ width: "100%", maxHeight: 620, objectFit: "contain", background: c.sand, border: `2px solid ${c.ink}`, borderRadius: 12 }} />
                    ))}
                    {m.content ? <Answer text={m.content} /> : null}
                    {m.sources?.length ? (
                      <aside
                        aria-label="Sources d'équipe"
                        style={{
                          padding: "10px 12px",
                          background: c.sand,
                          border: `1.5px solid ${line(0.3)}`,
                          borderRadius: 10,
                          fontSize: 12.5,
                          color: c.muted,
                        }}
                      >
                        <strong style={{ color: c.ink }}>Sources</strong>
                        <ul style={{ margin: "5px 0 0", paddingLeft: 18 }}>
                          {m.sources.map((source, index) => (
                            <li key={`${source.name}-${source.page}-${index}`}>
                              {source.name}{source.page ? `, page ${source.page}` : ""}
                            </li>
                          ))}
                        </ul>
                      </aside>
                    ) : null}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      {m.assistant ? (
                        <span
                          style={{
                            fontSize: 12,
                            color: c.faint,
                            fontFamily: f.mono,
                          }}
                        >
                          {m.assistant}
                        </span>
                      ) : null}
                      {/* Seulement sous la dernière réponse : plus haut, il
                          faudrait effacer tout ce qui suit sans le dire. */}
                      {rang === messages.length - 1 &&
                      !busy &&
                      !props.quota.exceeded ? (
                        <button
                          type="button"
                          onClick={() => void regenerer()}
                          title="Refaire cette réponse à partir de la même question"
                          style={{
                            padding: 0,
                            border: "none",
                            background: "transparent",
                            cursor: "pointer",
                            fontSize: 12,
                            color: c.faint,
                          }}
                        >
                          ↻ Régénérer
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            )}

            {pending ? (
              <div style={{ display: "flex", gap: 13, alignItems: "flex-start" }}>
                <div style={{ marginTop: 2 }}>
                  <LogoMark size={32} />
                </div>
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  {pending.text ? (
                    <Answer text={pending.text} />
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 15px",
                        width: "fit-content",
                        background: c.card,
                        border: `1.5px solid ${line(0.3)}`,
                        borderRadius: 12,
                      }}
                    >
                      <div style={{ display: "flex", gap: 5 }}>
                        {[0, 0.15, 0.3].map((delay) => (
                          <span
                            key={delay}
                            className="pinai-typing-dot"
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: "50%",
                              background: c.accent,
                              display: "block",
                              animationDelay: `${delay}s`,
                            }}
                          />
                        ))}
                      </div>
                      <span style={{ fontSize: 13, color: c.faint }}>
                        PinAI réfléchit… {dureeThinking(thinkingSeconds)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                style={{
                  padding: "12px 15px",
                  background: c.redBg,
                  border: `1.5px solid ${c.red}`,
                  borderRadius: 12,
                  fontSize: 14,
                }}
              >
                {error}
              </div>
            ) : null}

            <div ref={feedEnd} />
          </div>
        </div>

        <div style={{ padding: "8px 28px 26px" }}>
          {props.quota.exceeded ? (
            <div
              style={{
                maxWidth: 760,
                margin: "0 auto 10px",
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 16px",
                background: c.blush,
                border: `2px solid ${c.ink}`,
                borderRadius: 14,
                fontSize: 14,
              }}
            >
              <span style={{ flex: 1, textWrap: "pretty" }}>
                Vous avez atteint la limite incluse dans votre forfait pour ce
                semaine. Elle se remet à zéro le {props.quota.renewal}.
              </span>
              <Link
                href="/tarifs"
                style={{
                  flex: "none",
                  padding: "8px 14px",
                  background: c.accentDeep,
                  color: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 10,
                  fontSize: 13.5,
                  fontWeight: 600,
                }}
              >
                Changer de forfait
              </Link>
            </div>
          ) : null}
          <div
            className="chat-compose-box"
            onDragOver={(e) => {
              e.preventDefault();
              setSurvol(true);
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => {
              // Déposer une capture d'écran est le geste naturel. Sans cela le
              // navigateur ouvre l'image et quitte la conversation.
              e.preventDefault();
              setSurvol(false);
              onFiles(e.dataTransfer.files);
            }}
            style={{
              maxWidth: 760,
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              padding: "14px 15px",
              background: survol ? c.blush : c.card,
              border: `2px ${survol ? "dashed" : "solid"} ${c.ink}`,
              borderRadius: 18,
              boxShadow: `4px 4px 0 ${c.ink}`,
              opacity: props.quota.exceeded ? 0.55 : 1,
              transition: "background 120ms ease",
            }}
          >
            {documents.length > 0 || lecture > 0 ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {documents.map((d, i) => (
                  <PastilleDocument
                    key={`${d.nom}-${i}`}
                    nom={d.nom}
                    octets={d.octets}
                    tronque={d.tronque}
                    onRetirer={() =>
                      setDocuments((prev) => prev.filter((_, j) => j !== i))
                    }
                  />
                ))}
                {lecture > 0 ? (
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      padding: "6px 11px",
                      fontSize: 12.5,
                      color: c.muted,
                      background: c.sand,
                      border: `1.5px dashed ${line(0.35)}`,
                      borderRadius: 9,
                    }}
                  >
                    Lecture du document…
                  </span>
                ) : null}
              </div>
            ) : null}

            {attachments.length > 0 ? (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {attachments.map((a, i) => (
                  <div
                    key={`${a.name}-${i}`}
                    title={a.name}
                    style={{
                      position: "relative",
                      width: 66,
                      height: 66,
                      flex: "none",
                      border: `1.5px solid ${c.ink}`,
                      borderRadius: 9,
                      overflow: "hidden",
                      background: c.sand,
                    }}
                  >
                    {/* Une vignette dit en un coup d'oeil si on a joint la
                        bonne image ; un nom de fichier, non. La source est une
                        data URL locale : next/image n'a rien à optimiser. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={a.dataUrl}
                      alt={a.name}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                    <button
                      type="button"
                      aria-label={`Retirer ${a.name}`}
                      onClick={() =>
                        setAttachments((prev) => prev.filter((_, j) => j !== i))
                      }
                      style={{
                        position: "absolute",
                        top: 3,
                        right: 3,
                        width: 20,
                        height: 20,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: c.card,
                        border: `1.5px solid ${c.ink}`,
                        borderRadius: "50%",
                        cursor: "pointer",
                        padding: 0,
                        fontSize: 12,
                        lineHeight: 1,
                        color: c.ink,
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onPaste={(e) => {
                // Une capture d'écran vit dans le presse-papiers, pas sur le
                // disque : sans ceci il faudrait l'enregistrer d'abord.
                const fichiers = e.clipboardData?.files;
                const images = fichiers
                  ? Array.from(fichiers).filter((f) => f.type.startsWith("image/"))
                  : [];
                if (images.length > 0) {
                  e.preventDefault();
                  onFiles(fichiers);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={2}
              disabled={props.quota.exceeded}
              placeholder={
                props.quota.exceeded
                  ? "Limite du forfait atteinte pour cette semaine."
                  : "Écrivez à PinAI…"
              }
              aria-label="Message à PinAI"
              style={{
                width: "100%",
                resize: "none",
                border: "none",
                background: "transparent",
                color: c.ink,
                fontSize: 15,
                lineHeight: 1.6,
                padding: "2px 2px 0",
              }}
            />
            <div
              className="chat-compose-controls"
              style={{ display: "flex", alignItems: "center", gap: 9 }}
            >
              <div
                className="chat-compose-actions"
                style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}
              >
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPTE}
                  multiple
                  hidden
                  onChange={(e) => {
                    onFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <HButton
                  className="chat-compose-attachment"
                  title={
                    attachments.length >= MAX_IMAGES && documents.length >= MAX_DOCUMENTS
                      ? "Limite atteinte"
                      : "Joindre une image ou un document"
                  }
                  aria-label="Joindre une image ou un document"
                  disabled={
                    attachments.length >= MAX_IMAGES &&
                    documents.length >= MAX_DOCUMENTS
                  }
                  onClick={() => fileInput.current?.click()}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    height: 34,
                    padding: "0 12px 0 10px",
                    background: c.sand,
                    border: `1.5px solid ${c.ink}`,
                    borderRadius: 9,
                    cursor:
                      attachments.length >= MAX_IMAGES ? "not-allowed" : "pointer",
                    opacity: attachments.length >= MAX_IMAGES ? 0.45 : 1,
                    fontSize: 13,
                    color: c.ink,
                  }}
                  hover={
                    attachments.length >= MAX_IMAGES ? {} : { background: c.blush }
                  }
                >
                  <Trombone />
                  <span>
                    {attachments.length + documents.length > 0
                      ? `${attachments.length + documents.length} joint${attachments.length + documents.length > 1 ? "s" : ""}`
                      : "Joindre"}
                  </span>
                </HButton>

                <div
                  className="chat-compose-advanced"
                  style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}
                >
                  {props.personas.length > 1 ? (
                    <SelecteurAssistant
                      assistants={props.personas}
                      choisi={personaId}
                      ouvert={listeAssistants}
                      setOuvert={setListeAssistants}
                      onChoisir={(id) => {
                        setPersonaId(id);
                        setListeAssistants(false);
                      }}
                    />
                  ) : null}

                  <SelecteurEffort
                    choisi={effort}
                    ouvert={listeEffort}
                    setOuvert={setListeEffort}
                    onChoisir={(value) => {
                      setEffort(value);
                      setListeEffort(false);
                    }}
                  />

                  {supportsWebSearch ? <HButton
                    className="chat-compose-web"
                    onClick={() => {
                      setWebSearch((on) => !on);
                      setImageGeneration(false);
                    }}
                    aria-pressed={webSearch}
                    style={{ height: 34, padding: "0 11px", background: webSearch ? c.blush : c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 9, cursor: "pointer", fontSize: 13, color: c.ink }}
                    hover={{ background: c.blush }}
                  >
                    Web
                  </HButton> : null}
                  <HButton
                    className="chat-compose-image"
                    onClick={() => {
                      if (imageQuotaExceeded) return;
                      setImageGeneration((on) => !on);
                      setWebSearch(false);
                    }}
                    aria-pressed={imageGeneration}
                    aria-label={`Générer une image, ${imagesRemaining} restante${imagesRemaining > 1 ? "s" : ""}`}
                    title={imageQuotaExceeded ? "Quota d'images atteint pour ce cycle" : `${imagesRemaining} image${imagesRemaining > 1 ? "s" : ""} restante${imagesRemaining > 1 ? "s" : ""} pour ce cycle`}
                    disabled={imageQuotaExceeded}
                    style={{ height: 34, padding: "0 11px", background: imageGeneration ? c.blush : c.sand, border: `1.5px solid ${c.ink}`, borderRadius: 9, cursor: imageQuotaExceeded ? "not-allowed" : "pointer", opacity: imageQuotaExceeded ? 0.5 : 1, fontSize: 13, color: c.ink }}
                    hover={imageQuotaExceeded ? {} : { background: c.blush }}
                  >
                    Image · {imagesRemaining}
                  </HButton>
                </div>

                <OptionsComposeurMobile
                  assistants={props.personas}
                  personaId={personaId}
                  effort={effort}
                  webSearch={webSearch && supportsWebSearch}
                  supportsWebSearch={supportsWebSearch}
                  imageGeneration={imageGeneration}
                  imagesRemaining={imagesRemaining}
                  imageQuotaExceeded={imageQuotaExceeded}
                  ouvert={optionsComposeurOuvertes}
                  setOuvert={setOptionsComposeurOuvertes}
                  onPersona={(id) => setPersonaId(id)}
                  onEffort={setEffort}
                  onWeb={() => {
                    setWebSearch((on) => !on);
                    setImageGeneration(false);
                  }}
                  onImage={() => {
                    if (imageQuotaExceeded) return;
                    setImageGeneration((on) => !on);
                    setWebSearch(false);
                  }}
                />
              </div>


              <div className="chat-compose-spacer" style={{ flex: 1 }} />
              <span
                className="chat-compose-hint"
                style={{ fontSize: 11.5, color: c.faint, fontFamily: f.mono }}
              >
                ⏎ envoyer
              </span>
              <HButton
                className="chat-compose-send"
                onClick={() => (busy ? abort.current?.abort() : void send())}
                aria-label={busy ? "Arrêter" : "Envoyer"}
                disabled={props.quota.exceeded}
                style={{
                  width: 38,
                  height: 38,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: c.accentDeep,
                  color: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 11,
                  cursor: props.quota.exceeded ? "not-allowed" : "pointer",
                  fontSize: 16,
                  lineHeight: 1,
                }}
                hover={{ background: c.accentHover }}
                active={{ transform: "translate(1px,1px)" }}
              >
                {busy ? "■" : "↑"}
              </HButton>
            </div>
          </div>
          <div
            style={{
              maxWidth: 760,
              margin: "9px auto 0",
              textAlign: "center",
              fontSize: 11.5,
              color: c.faint,
            }}
          >
            PinAI peut se tromper. Vérifiez les informations importantes.
          </div>
        </div>
      </main>

      {memoryOpen ? (
        <MemoryDrawer
          memories={memories}
          memoryOn={memoryOn}
          newMemory={newMemory}
          onNewMemory={setNewMemory}
          onAdd={addMemory}
          onClose={() => setMemoryOpen(false)}
          onToggle={toggleMemory}
          onSave={saveMemory}
          onRemove={removeMemory}
          onClear={clearMemory}
        />
      ) : null}

      {alerteQuota !== null ? (
        <AlerteQuota
          seuil={alerteQuota}
          pourcentage={quotaPct}
          renouvellement={props.quota.renewal}
          onFermer={() => setAlerteQuota(null)}
        />
      ) : null}
    </div>
  );
}

function MemoryDrawer({
  memories,
  memoryOn,
  newMemory,
  onNewMemory,
  onAdd,
  onClose,
  onToggle,
  onSave,
  onRemove,
  onClear,
}: {
  memories: ChatMemory[];
  memoryOn: boolean;
  newMemory: string;
  onNewMemory: (v: string) => void;
  onAdd: () => void;
  onClose: () => void;
  onToggle: () => void;
  onSave: (id: string, content: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 20,
        display: "flex",
        justifyContent: "flex-end",
        background: "rgba(58,40,30,0.28)",
      }}
    >
      <div onClick={onClose} style={{ flex: 1 }} aria-hidden />
      <div
        style={{
          width: 400,
          maxWidth: "92vw",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: c.paper,
          borderLeft: `2px solid ${c.ink}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 14,
            padding: "20px 22px",
            borderBottom: `2px solid ${c.ink}`,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <h2
              id="memoire-titre"
              style={{ margin: 0, fontFamily: f.serif, fontSize: 22, fontWeight: 500 }}
            >
              Mémoire
            </h2>
            <span style={{ fontSize: 12.5, color: c.faint }}>
              Ce que PinAI retient d&apos;une conversation à l&apos;autre
            </span>
          </div>
          <HButton
            onClick={onClose}
            aria-label="Fermer"
            style={{
              width: 30,
              height: 30,
              flex: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: c.card,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 15,
              color: c.ink,
            }}
            hover={{ background: c.blush }}
          >
            ×
          </HButton>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 22px",
            borderBottom: `1.5px solid ${line(0.2)}`,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              lineHeight: 1.35,
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 500 }}>Mémoire active</span>
            <span style={{ fontSize: 12.5, color: c.faint }}>
              PinAI ne garde que les informations durables et utiles.
            </span>
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={memoryOn}
            // Le nom accessible doit suivre l'action disponible : figé sur
            // « Activer », il contredisait `aria-pressed` une fois la mémoire
            // active.
            aria-label={memoryOn ? "Désactiver la mémoire" : "Activer la mémoire"}
            style={{
              width: 44,
              height: 25,
              flex: "none",
              borderRadius: 99,
              border: `2px solid ${c.ink}`,
              cursor: "pointer",
              padding: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: memoryOn ? "flex-end" : "flex-start",
              background: memoryOn ? c.accent : c.clay,
            }}
          >
            <span
              style={{
                width: 17,
                height: 17,
                borderRadius: "50%",
                background: c.ink,
                display: "block",
              }}
            />
          </button>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "16px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {memories.map((note, rang) => (
            <div
              key={note.id}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                padding: "14px 15px",
                background: c.card,
                border: `1.5px ${note.source === "AI" ? "solid" : "dashed"} ${line(
                  note.source === "AI" ? 0.35 : 0.45
                )}`,
                borderRadius: 12,
              }}
            >
              <textarea
                defaultValue={note.content}
                // Toutes les notes portaient le même nom : dans la liste de
                // champs d'un lecteur d'écran, elles étaient indiscernables.
                aria-label={`Note de mémoire ${rang + 1} sur ${memories.length}`}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== note.content) onSave(note.id, v);
                }}
                rows={Math.max(1, Math.ceil(note.content.length / 42))}
                style={{
                  width: "calc(100% + 12px)",
                  padding: "4px 6px",
                  margin: "-4px -6px",
                  background: "transparent",
                  border: "1.5px solid transparent",
                  borderRadius: 7,
                  fontSize: 14.5,
                  lineHeight: 1.5,
                  color: c.ink,
                  resize: "none",
                  overflow: "hidden",
                }}
              />
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    fontSize: 12,
                    color: c.faint,
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  {note.meta}
                </span>
                <HButton
                  onClick={() => onRemove(note.id)}
                  style={{
                    flex: "none",
                    padding: "3px 10px",
                    fontSize: 12,
                    background: c.card,
                    border: `1.5px solid ${line(0.4)}`,
                    borderRadius: 7,
                    cursor: "pointer",
                    color: c.muted,
                  }}
                  hover={{ borderColor: c.red, color: c.ink }}
                >
                  Supprimer
                </HButton>
              </div>
            </div>
          ))}
          {memories.length === 0 ? (
            <p
              style={{
                margin: 0,
                fontSize: 14,
                color: c.faint,
                textWrap: "pretty",
              }}
            >
              Rien en mémoire pour l&apos;instant. PinAI ajoutera une note quand
              vous lui direz quelque chose qui vaut la peine d&apos;être retenu.
            </p>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            padding: "16px 22px",
            borderTop: `2px solid ${c.ink}`,
          }}
        >
          <div style={{ display: "flex", gap: 9 }}>
            <input
              value={newMemory}
              onChange={(e) => onNewMemory(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onAdd();
                }
              }}
              placeholder="Ajouter une note vous-même…"
              aria-label="Ajouter une note de mémoire"
              style={{
                flex: 1,
                minWidth: 0,
                padding: "10px 12px",
                background: c.card,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 10,
                fontSize: 14,
                color: c.ink,
              }}
            />
            <HButton
              onClick={onAdd}
              style={{
                flex: "none",
                padding: "10px 15px",
                background: c.accentDeep,
                color: c.card,
                border: `2px solid ${c.ink}`,
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
              }}
              hover={{ background: c.accentHover }}
            >
              Ajouter
            </HButton>
          </div>
          <button
            type="button"
            onClick={onClear}
            style={{
              alignSelf: "flex-start",
              padding: 0,
              background: "none",
              border: "none",
              fontSize: 13,
              color: c.faint,
              cursor: "pointer",
              textDecoration: "underline",
            }}
          >
            Tout effacer
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Les réglages prennent inutilement toute la largeur du composeur sur un
 * téléphone. Ils restent tous disponibles, mais derrière une seule entrée
 * « Options » qui s'ouvre au-dessus de la zone de saisie.
 */
function OptionsComposeurMobile({
  assistants,
  personaId,
  effort,
  webSearch,
  supportsWebSearch,
  imageGeneration,
  imagesRemaining,
  imageQuotaExceeded,
  ouvert,
  setOuvert,
  onPersona,
  onEffort,
  onWeb,
  onImage,
}: {
  assistants: { id: string; name: string; tagline: string | null }[];
  personaId: string | null;
  effort: "low" | "medium" | "high" | "";
  webSearch: boolean;
  supportsWebSearch: boolean;
  imageGeneration: boolean;
  imagesRemaining: number;
  imageQuotaExceeded: boolean;
  ouvert: boolean;
  setOuvert: (value: boolean) => void;
  onPersona: (id: string) => void;
  onEffort: (value: "low" | "medium" | "high" | "") => void;
  onWeb: () => void;
  onImage: () => void;
}) {
  const optionsEffort: {
    value: "low" | "medium" | "high" | "";
    label: string;
  }[] = [
    { value: "", label: "Par défaut" },
    { value: "low", label: "Rapide" },
    { value: "medium", label: "Équilibrée" },
    { value: "high", label: "Approfondie" },
  ];
  const assistantActuel = assistants.find((assistant) => assistant.id === personaId);
  const actif = effort || webSearch || imageGeneration;

  return (
    <div className="chat-compose-mobile-options" style={{ position: "relative" }}>
      <HButton
        onClick={() => setOuvert(!ouvert)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          height: 34,
          padding: "0 11px",
          background: ouvert || actif ? c.blush : c.sand,
          border: `1.5px solid ${c.ink}`,
          borderRadius: 9,
          cursor: "pointer",
          fontSize: 13,
          color: c.ink,
          whiteSpace: "nowrap",
        }}
        hover={{ background: c.blush }}
      >
        <span style={{ fontWeight: 500 }}>Options</span>
        <svg
          viewBox="0 0 24 24"
          width={13}
          height={13}
          fill="none"
          stroke={c.ink}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          style={{
            flex: "none",
            transform: ouvert ? "rotate(180deg)" : undefined,
            transition: "transform 140ms ease",
          }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </HButton>

      {ouvert ? (
        <>
          <button
            type="button"
            aria-label="Fermer les options du message"
            onClick={() => setOuvert(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 30,
              background: "transparent",
              border: "none",
              cursor: "default",
            }}
          />
          <div
            className="chat-compose-mobile-menu"
            role="menu"
            aria-label="Options du message"
            style={{
              position: "absolute",
              right: 0,
              bottom: "calc(100% + 8px)",
              zIndex: 31,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              padding: 12,
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 13,
              boxShadow: `4px 4px 0 ${c.ink}`,
            }}
          >
            {assistants.length > 1 ? (
              <div>
                <p className="chat-compose-mobile-menu-label">Assistant</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {assistants.map((assistant) => (
                    <HButton
                      key={assistant.id}
                      role="menuitemradio"
                      aria-checked={assistant.id === personaId}
                      onClick={() => {
                        onPersona(assistant.id);
                        setOuvert(false);
                      }}
                      style={menuOptionStyle(assistant.id === personaId)}
                      hover={{ background: c.blush }}
                    >
                      {assistant.name}
                    </HButton>
                  ))}
                </div>
              </div>
            ) : assistantActuel ? (
              <div>
                <p className="chat-compose-mobile-menu-label">Assistant</p>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{assistantActuel.name}</span>
              </div>
            ) : null}

            <div>
              <p className="chat-compose-mobile-menu-label">Réponse</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {optionsEffort.map((option) => (
                  <HButton
                    key={option.value || "default"}
                    role="menuitemradio"
                    aria-checked={option.value === effort}
                    onClick={() => {
                      onEffort(option.value);
                      setOuvert(false);
                    }}
                    style={menuOptionStyle(option.value === effort)}
                    hover={{ background: c.blush }}
                  >
                    {option.label}
                  </HButton>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
              {supportsWebSearch ? <HButton
                role="menuitemcheckbox"
                aria-checked={webSearch}
                onClick={() => {
                  onWeb();
                  setOuvert(false);
                }}
                style={menuOptionStyle(webSearch)}
                hover={{ background: c.blush }}
              >
                Web{webSearch ? " · activé" : ""}
              </HButton> : null}
              <HButton
                role="menuitemcheckbox"
                aria-checked={imageGeneration}
                disabled={imageQuotaExceeded}
                onClick={() => {
                  onImage();
                  setOuvert(false);
                }}
                style={{
                  ...menuOptionStyle(imageGeneration),
                  opacity: imageQuotaExceeded ? 0.5 : 1,
                  cursor: imageQuotaExceeded ? "not-allowed" : "pointer",
                }}
                hover={imageQuotaExceeded ? {} : { background: c.blush }}
              >
                Image · {imagesRemaining}
              </HButton>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function menuOptionStyle(selected: boolean) {
  return {
    minHeight: 34,
    padding: "6px 9px",
    border: `1.5px solid ${c.ink}`,
    borderRadius: 8,
    background: selected ? c.blush : c.sand,
    color: c.ink,
    cursor: "pointer",
    fontSize: 12.5,
    fontWeight: 600,
    textAlign: "center" as const,
  };
}

/**
 * Choix de l'assistant, en liste déroulante.
 *
 * La rangée de pastilles ne tenait plus dès trois assistants, et n'avait la
 * place d'afficher que leur nom. Ici, chaque ligne montre aussi ce à quoi
 * l'assistant sert, ce qui est le seul critère de choix : le modèle qui tourne
 * derrière ne regarde pas l'utilisateur.
 */
function SelecteurAssistant({
  assistants,
  choisi,
  ouvert,
  setOuvert,
  onChoisir,
}: {
  assistants: { id: string; name: string; tagline: string | null }[];
  choisi: string | null;
  ouvert: boolean;
  setOuvert: (v: boolean) => void;
  onChoisir: (id: string) => void;
}) {
  const actuel = assistants.find((a) => a.id === choisi) ?? assistants[0];

  return (
    <div className="chat-select-assistant" style={{ position: "relative" }}>
      <HButton
        onClick={() => setOuvert(!ouvert)}
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        title={actuel?.tagline ?? actuel?.name}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          height: 34,
          padding: "0 10px 0 12px",
          background: ouvert ? c.blush : c.sand,
          border: `1.5px solid ${c.ink}`,
          borderRadius: 9,
          cursor: "pointer",
          fontSize: 13,
          color: c.ink,
        }}
        hover={{ background: c.blush }}
      >
        <span style={{ fontWeight: 500 }}>{actuel?.name}</span>
        <svg
          viewBox="0 0 24 24"
          width={13}
          height={13}
          fill="none"
          stroke={c.ink}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          style={{
            flex: "none",
            transform: ouvert ? "rotate(180deg)" : undefined,
            transition: "transform 140ms ease",
          }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </HButton>

      {ouvert ? (
        <>
          {/* Un clic n'importe où ailleurs referme la liste. */}
          <button
            type="button"
            aria-label="Fermer la liste"
            onClick={() => setOuvert(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 30,
              background: "transparent",
              border: "none",
              cursor: "default",
            }}
          />
          <div
            className="chat-select-menu"
            role="listbox"
            style={{
              position: "absolute",
              bottom: "calc(100% + 8px)",
              left: 0,
              zIndex: 31,
              minWidth: 250,
              maxWidth: 320,
              display: "flex",
              flexDirection: "column",
              padding: 5,
              gap: 2,
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 13,
              boxShadow: `4px 4px 0 ${c.ink}`,
            }}
          >
            {assistants.map((a) => (
              <HButton
                key={a.id}
                role="option"
                aria-selected={a.id === choisi}
                onClick={() => onChoisir(a.id)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 2,
                  padding: "8px 10px",
                  borderRadius: 9,
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  background: a.id === choisi ? c.blush : "transparent",
                  color: c.ink,
                }}
                hover={{ background: a.id === choisi ? c.blush : c.sand }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{a.name}</span>
                {a.tagline ? (
                  <span style={{ fontSize: 12, color: c.muted, lineHeight: 1.35 }}>
                    {a.tagline}
                  </span>
                ) : null}
              </HButton>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Même geste et même habillage que le choix d'assistant, pour la vitesse. */
function SelecteurEffort({
  choisi,
  ouvert,
  setOuvert,
  onChoisir,
}: {
  choisi: "low" | "medium" | "high" | "";
  ouvert: boolean;
  setOuvert: (v: boolean) => void;
  onChoisir: (value: "low" | "medium" | "high" | "") => void;
}) {
  const options: {
    value: "low" | "medium" | "high" | "";
    label: string;
    hint: string;
  }[] = [
    { value: "", label: "Par défaut", hint: "Réglage de l'assistant" },
    { value: "low", label: "⚡ Rapide", hint: "Réfléchit le moins possible" },
    { value: "medium", label: "◐ Équilibrée", hint: "Bon compromis" },
    { value: "high", label: "◉ Approfondie", hint: "Prend davantage le temps" },
  ];
  const actuel = options.find((option) => option.value === choisi) ?? options[0];

  return (
    <div className="chat-select-effort" style={{ position: "relative" }}>
      <HButton
        onClick={() => setOuvert(!ouvert)}
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        title="Vitesse et profondeur des réponses"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          height: 34,
          padding: "0 10px 0 12px",
          background: ouvert || choisi ? c.blush : c.sand,
          border: `1.5px solid ${c.ink}`,
          borderRadius: 9,
          cursor: "pointer",
          fontSize: 13,
          color: c.ink,
        }}
        hover={{ background: c.blush }}
      >
        <span style={{ fontWeight: 500 }}>{actuel.label}</span>
        <svg
          viewBox="0 0 24 24"
          width={13}
          height={13}
          fill="none"
          stroke={c.ink}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          style={{
            flex: "none",
            transform: ouvert ? "rotate(180deg)" : undefined,
            transition: "transform 140ms ease",
          }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </HButton>

      {ouvert ? (
        <>
          <button
            type="button"
            aria-label="Fermer le choix de vitesse"
            onClick={() => setOuvert(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 30,
              background: "transparent",
              border: "none",
              cursor: "default",
            }}
          />
          <div
            className="chat-select-menu"
            role="listbox"
            style={{
              position: "absolute",
              bottom: "calc(100% + 8px)",
              left: 0,
              zIndex: 31,
              minWidth: 230,
              display: "flex",
              flexDirection: "column",
              padding: 5,
              gap: 2,
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 13,
              boxShadow: `4px 4px 0 ${c.ink}`,
            }}
          >
            {options.map((option) => (
              <HButton
                key={option.value || "assistant"}
                role="option"
                aria-selected={option.value === choisi}
                onClick={() => onChoisir(option.value)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 2,
                  padding: "8px 10px",
                  borderRadius: 9,
                  border: "none",
                  cursor: "pointer",
                  textAlign: "left",
                  background: option.value === choisi ? c.blush : "transparent",
                  color: c.ink,
                }}
                hover={{ background: option.value === choisi ? c.blush : c.sand }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{option.label}</span>
                <span style={{ fontSize: 12, color: c.muted, lineHeight: 1.35 }}>
                  {option.hint}
                </span>
              </HButton>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}


/**
 * Un document joint, réduit à ce qui compte : son nom, son poids, et le fait
 * qu'il ait été coupé. Le contenu, lui, est déjà parti au serveur.
 */
function PastilleDocument({
  nom,
  octets,
  tronque,
  discret = false,
  onRetirer,
}: {
  nom: string;
  octets?: number;
  tronque?: boolean;
  discret?: boolean;
  onRetirer?: () => void;
}) {
  const poids =
    octets === undefined
      ? null
      : octets > 1024 * 1024
        ? `${(octets / 1024 / 1024).toFixed(1)} Mo`
        : `${Math.max(1, Math.round(octets / 1024))} Ko`;

  return (
    <span
      title={tronque ? `${nom} — trop long, seul le début a été lu` : nom}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        maxWidth: 260,
        padding: discret ? "4px 9px" : "6px 10px",
        background: discret ? "transparent" : c.sand,
        border: `1.5px solid ${discret ? line(0.25) : c.ink}`,
        borderRadius: 9,
        fontSize: 12.5,
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={13}
        height={13}
        fill="none"
        stroke={c.ink}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        style={{ flex: "none" }}
      >
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
        <path d="M14 3v5h5" />
      </svg>
      <span
        style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {nom}
      </span>
      {tronque ? (
        <span style={{ color: c.muted, flex: "none" }}>coupé</span>
      ) : null}
      {poids ? (
        <span style={{ color: c.faint, flex: "none", fontFamily: f.mono }}>
          {poids}
        </span>
      ) : null}
      {onRetirer ? (
        <button
          type="button"
          aria-label={`Retirer ${nom}`}
          onClick={onRetirer}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
            flex: "none",
            fontSize: 14,
            lineHeight: 1,
            color: c.muted,
          }}
        >
          ×
        </button>
      ) : null}
    </span>
  );
}
