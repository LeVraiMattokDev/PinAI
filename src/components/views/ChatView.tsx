"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HButton } from "@/components/ui/interactive";
import { LogoMark } from "@/components/ui/Logo";
import { highlight } from "@/lib/highlight";
import { c, f, hatch, line } from "@/lib/theme";

/**
 * Écran de conversation, porté depuis PinAI Chat.dc.html.
 *
 * Les données sont encore celles de la maquette : la branche 2 du chantier
 * remplace CONVOS / BASE / MEMORIES par les conversations, messages et
 * mémoires de l'utilisateur connecté, et `send()` par un appel streamé à
 * l'API OpenRouter côté serveur.
 *
 * La génération d'images de la maquette (bascule « Générer une image » et
 * sélecteur Esquisse / Corail) est volontairement absente : seule la vision
 * (envoi d'images au modèle) est prévue pour l'instant.
 */

type CodeBlock = { lang: string; source: string };

type Message = {
  id: string;
  role: "user" | "ai";
  paras: string[];
  image?: string | null;
  thinking?: string | null;
  thinkTime?: string;
  code?: CodeBlock | null;
  showActions?: boolean;
};

type MemoryNote = {
  id: string;
  text: string;
  meta: string;
  /** true = ajoutée par PinAI, false = ajoutée à la main par l'utilisateur */
  auto: boolean;
};

const SNIPPET = `// Regroupe une liste d'objets par une clé
function groupBy(items, key) {
  return items.reduce((acc, item) => {
    const k = item[key] ?? "sans valeur";
    (acc[k] ||= []).push(item);
    return acc;
  }, {});
}

const parVille = groupBy(clients, "ville");`;

const CONVOS = [
  { id: "c1", title: "Regrouper des objets en JavaScript", date: "Aujourd'hui · 14:02" },
  { id: "c2", title: "Relire la maquette de la page d'accueil", date: "Aujourd'hui · 09:41" },
  { id: "c3", title: "Traduire un e-mail en anglais", date: "Hier" },
  { id: "c4", title: "Résumé d'un article de presse", date: "Hier" },
  { id: "c5", title: "Idées de titres pour une conférence", date: "28 août" },
  { id: "c6", title: "Affiche pour la fête du quartier", date: "26 août" },
];

const BASE: Message[] = [
  {
    id: "m-1",
    role: "user",
    paras: [
      "Comment regrouper une liste d'objets par une de leurs clés en JavaScript, sans bibliothèque ?",
    ],
  },
  {
    id: "m-2",
    role: "ai",
    paras: [
      "Un reduce suffit. L'idée est de construire un objet dont chaque clé contient le tableau des éléments correspondants.",
      "La valeur de repli évite qu'un élément sans la clé disparaisse silencieusement :",
    ],
    code: { lang: "javascript", source: SNIPPET },
    showActions: true,
  },
  {
    id: "m-3",
    role: "user",
    paras: [
      "Merci. Autre sujet : voici la maquette de ma page d'accueil, la mise en page tient la route ?",
    ],
    image: "maquette-accueil.png",
  },
  {
    id: "m-4",
    role: "ai",
    paras: [
      "La grille fonctionne bien : les vignettes gardent un rapport constant et les titres restent lisibles à petite taille. Deux remarques.",
      "D'abord, l'écart entre les colonnes est plus serré que celui entre les lignes, ce qui casse la lecture verticale. Ensuite, les étiquettes se confondent avec les légendes ; un fond plein les distinguerait immédiatement.",
      "Si vous voulez, je peux détailler les valeurs d'espacement à appliquer.",
    ],
    showActions: true,
  },
];

const MEMORIES: MemoryNote[] = [
  {
    id: "m1",
    text: "Écrit en français, tutoie rarement : préfère le vouvoiement.",
    meta: "Ajouté par PinAI · 12 août",
    auto: true,
  },
  {
    id: "m2",
    text: "Travaille en design d'interface, surtout sur des maquettes web.",
    meta: "Ajouté par PinAI · 18 août",
    auto: true,
  },
  {
    id: "m3",
    text: "Veut des réponses courtes, avec un exemple de code quand c'est technique.",
    meta: "Ajouté par PinAI · 24 août",
    auto: true,
  },
  {
    id: "m4",
    text: "Utilise JavaScript sans framework sur ses projets personnels.",
    meta: "Ajouté par vous · 28 août",
    auto: false,
  },
];

/** Repère grossier des phrases qui valent une note de mémoire. */
const WORTH_REMEMBERING =
  /\b(je |j'|mon |ma |mes |toujours|jamais|préfère|plutôt)/i;

export function ChatView() {
  const [active, setActive] = useState("c1");
  const [messages, setMessages] = useState<Message[]>(BASE);
  const [draft, setDraft] = useState("");
  const [deep, setDeep] = useState(false);
  const [typing, setTyping] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryOn, setMemoryOn] = useState(true);
  const [memories, setMemories] = useState<MemoryNote[]>(MEMORIES);
  const [newMemory, setNewMemory] = useState("");

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedEnd = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    feedEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing]);

  const conv = CONVOS.find((x) => x.id === active) ?? CONVOS[0];

  function send() {
    const text = draft.trim();
    if (!text || typing) return;

    const worth = memoryOn && WORTH_REMEMBERING.test(text);
    const note = worth
      ? text.length > 90
        ? `${text.slice(0, 88).trim()}…`
        : text
      : null;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", paras: [text] },
    ]);
    setDraft("");
    setTyping(true);

    // Réponse simulée en attendant le branchement sur OpenRouter.
    timer.current = setTimeout(() => {
      setTyping(false);
      if (note) {
        setMemories((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            text: note,
            meta: "Ajouté par PinAI · à l'instant",
            auto: true,
          },
        ]);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "ai",
          thinking: deep
            ? "Je reformule la demande, je vérifie les points ambigus, puis je construis la réponse avant de l'écrire."
            : null,
          thinkTime: "8 s",
          paras: [
            deep
              ? "J'ai pris le temps de reprendre la question dans son ensemble. Voici ce que je retiens et ce que je vous propose comme prochaine étape."
              : "Voici une première piste. Dites-moi si vous voulez que j'aille plus loin sur un point précis.",
          ],
          showActions: true,
        },
      ]);
    }, 1100);
  }

  function addMemory() {
    const t = newMemory.trim();
    if (!t) return;
    setMemories((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        text: t,
        meta: "Ajouté par vous · à l'instant",
        auto: false,
      },
    ]);
    setNewMemory("");
  }

  function copyCode(id: string, source: string) {
    if (navigator.clipboard) void navigator.clipboard.writeText(source);
    setCopied(id);
    setTimeout(() => setCopied((v) => (v === id ? null : v)), 1600);
  }

  return (
    <div
      className="chat-scope"
      style={{
        display: "flex",
        height: "100vh",
        minHeight: 640,
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 15,
        lineHeight: 1.6,
        overflow: "hidden",
      }}
    >
      <aside
        style={{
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
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <LogoMark size={36} />
          <div
            style={{
              fontFamily: f.serif,
              fontSize: 22,
              letterSpacing: "-0.01em",
            }}
          >
            PinAI
          </div>
        </div>

        <HButton
          onClick={() => {
            setMessages([]);
            setDraft("");
            setTyping(false);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            width: "100%",
            padding: "11px 14px",
            background: c.accent,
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
          {CONVOS.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setActive(x.id)}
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
                background: x.id === active ? c.blush : "transparent",
                border: `1.5px solid ${x.id === active ? c.ink : "transparent"}`,
                color: c.ink,
              }}
            >
              <span
                style={{
                  fontWeight: x.id === active ? 600 : 400,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "100%",
                }}
              >
                {x.title}
              </span>
              <span style={{ fontSize: 11.5, color: c.faint }}>{x.date}</span>
            </button>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            padding: "12px 13px",
            background: c.card,
            border: `1.5px solid ${line(0.35)}`,
            borderRadius: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              fontSize: 12,
            }}
          >
            <span style={{ color: c.faint }}>Forfait Atelier</span>
            <span style={{ fontFamily: f.mono, fontSize: 11.5 }}>
              64 % utilisés
            </span>
          </div>
          <div
            style={{
              height: 7,
              border: `1.5px solid ${c.ink}`,
              borderRadius: 99,
              background: c.sand,
              overflow: "hidden",
            }}
          >
            <div style={{ height: "100%", width: "64%", background: c.accent }} />
          </div>
          <div style={{ fontSize: 11.5, color: c.faint }}>
            Renouvellement le 14 octobre
          </div>
        </div>

        <Link
          href="/parametres"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            width: "100%",
            padding: "8px 6px",
            background: "transparent",
            borderTop: `1.5px solid ${line(0.18)}`,
            paddingTop: 14,
            cursor: "pointer",
            textAlign: "left",
            color: c.ink,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              flex: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: c.clay,
              border: `1.5px solid ${c.ink}`,
              borderRadius: "50%",
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            CM
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", lineHeight: 1.3 }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 500 }}>
              Camille Moreau
            </span>
            <span style={{ fontSize: 11.5, color: c.faint }}>
              Paramètres du compte
            </span>
          </div>
        </Link>
      </aside>

      <main
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header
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
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.25,
            }}
          >
            <span style={{ fontFamily: f.serif, fontSize: 20 }}>
              {conv.title}
            </span>
            <span style={{ fontSize: 12, color: c.faint }}>
              {messages.length} messages · {conv.date}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                padding: "5px 11px",
                fontSize: 12,
                fontWeight: 500,
                border: `1.5px solid ${line(0.35)}`,
                borderRadius: 99,
                background: c.card,
              }}
            >
              PinAI v2 · Atelier
            </span>
            <HButton
              style={{
                width: 34,
                height: 34,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: c.card,
                border: `1.5px solid ${c.ink}`,
                borderRadius: 9,
                cursor: "pointer",
                fontSize: 16,
                color: c.ink,
              }}
              hover={{ background: c.blush }}
            >
              ⋯
            </HButton>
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
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} style={{ display: "flex", justifyContent: "flex-end" }}>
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
                    {m.image ? (
                      <div
                        style={{
                          height: 170,
                          border: `1.5px solid ${c.ink}`,
                          borderRadius: 10,
                          display: "flex",
                          alignItems: "flex-end",
                          padding: 10,
                          background: hatch(9),
                        }}
                      >
                        <span
                          style={{
                            fontFamily: f.mono,
                            fontSize: 10.5,
                            padding: "3px 7px",
                            background: c.card,
                            border: `1px solid ${c.ink}`,
                            borderRadius: 5,
                          }}
                        >
                          {m.image}
                        </span>
                      </div>
                    ) : null}
                    {m.paras.map((p, i) => (
                      <p key={i} style={{ margin: 0, textWrap: "pretty" }}>
                        {p}
                      </p>
                    ))}
                  </div>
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
                    {m.thinking ? (
                      <div
                        style={{
                          padding: "12px 15px",
                          background: c.sand,
                          border: `1.5px dashed ${line(0.45)}`,
                          borderRadius: 12,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase",
                            color: c.faint,
                            marginBottom: 5,
                          }}
                        >
                          Réflexion approfondie · {m.thinkTime}
                        </div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: 14,
                            color: c.muted,
                            fontStyle: "italic",
                            textWrap: "pretty",
                          }}
                        >
                          {m.thinking}
                        </p>
                      </div>
                    ) : null}

                    {m.paras.map((p, i) => (
                      <p key={i} style={{ margin: 0, textWrap: "pretty" }}>
                        {p}
                      </p>
                    ))}

                    {m.code ? (
                      <div
                        style={{
                          border: `2px solid ${c.ink}`,
                          borderRadius: 12,
                          overflow: "hidden",
                          background: "#FBF8EE",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "8px 12px",
                            background: c.sand,
                            borderBottom: `1.5px solid ${c.ink}`,
                          }}
                        >
                          <span
                            style={{
                              fontFamily: f.mono,
                              fontSize: 11.5,
                              color: c.faint,
                            }}
                          >
                            {m.code.lang}
                          </span>
                          <HButton
                            onClick={() => copyCode(m.id, m.code!.source)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "4px 10px",
                              fontSize: 11.5,
                              fontWeight: 500,
                              background: c.card,
                              border: `1.5px solid ${c.ink}`,
                              borderRadius: 7,
                              cursor: "pointer",
                              color: c.ink,
                            }}
                            hover={{ background: c.blush }}
                          >
                            {copied === m.id ? "Copié" : "Copier"}
                          </HButton>
                        </div>
                        <div
                          style={{
                            padding: "14px 16px",
                            fontFamily: f.mono,
                            fontSize: 13,
                            lineHeight: 1.75,
                            overflowX: "auto",
                          }}
                        >
                          {highlight(m.code.source).map((tokens, li) => (
                            <div key={li} style={{ whiteSpace: "pre" }}>
                              {tokens.map((tok, ti) => (
                                <span key={ti} style={{ color: tok.c }}>
                                  {tok.t}
                                </span>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {m.image ? (
                      <div
                        style={{
                          height: 250,
                          border: `2px solid ${c.ink}`,
                          borderRadius: 12,
                          display: "flex",
                          alignItems: "flex-end",
                          padding: 12,
                          background: hatch(10),
                        }}
                      >
                        <span
                          style={{
                            fontFamily: f.mono,
                            fontSize: 11,
                            padding: "4px 8px",
                            background: c.card,
                            border: `1.5px solid ${c.ink}`,
                            borderRadius: 6,
                          }}
                        >
                          {m.image}
                        </span>
                      </div>
                    ) : null}

                    {m.showActions ? (
                      <div style={{ display: "flex", gap: 8, marginTop: -2 }}>
                        {["Copier", "Régénérer"].map((label) => (
                          <HButton
                            key={label}
                            style={{
                              padding: "4px 10px",
                              fontSize: 12,
                              background: "transparent",
                              border: `1.5px solid ${line(0.28)}`,
                              borderRadius: 7,
                              cursor: "pointer",
                              color: c.faint,
                            }}
                            hover={{ color: c.ink, borderColor: c.ink }}
                          >
                            {label}
                          </HButton>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            )}

            {typing ? (
              <div style={{ display: "flex", gap: 13, alignItems: "center" }}>
                <LogoMark size={32} />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 15px",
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
                    {deep ? "PinAI réfléchit en profondeur…" : "PinAI rédige…"}
                  </span>
                </div>
              </div>
            ) : null}

            <div ref={feedEnd} />
          </div>
        </div>

        <div style={{ padding: "8px 28px 26px" }}>
          <div
            style={{
              maxWidth: 760,
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              padding: "14px 15px",
              background: c.card,
              border: `2px solid ${c.ink}`,
              borderRadius: 18,
              boxShadow: `4px 4px 0 ${c.ink}`,
            }}
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={2}
              placeholder="Écrivez à PinAI…"
              aria-label="Message à PinAI"
              style={{
                width: "100%",
                resize: "none",
                border: "none",
                outline: "none",
                background: "transparent",
                color: c.ink,
                fontSize: 15,
                lineHeight: 1.6,
                padding: "2px 2px 0",
              }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <HButton
                title="Joindre une image"
                aria-label="Joindre une image"
                style={{
                  width: 34,
                  height: 34,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: c.sand,
                  border: `1.5px solid ${c.ink}`,
                  borderRadius: 9,
                  cursor: "pointer",
                  fontSize: 15,
                  color: c.ink,
                }}
                hover={{ background: c.blush }}
              >
                ▣
              </HButton>

              <button
                type="button"
                onClick={() => setDeep((v) => !v)}
                aria-pressed={deep}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 12px 6px 8px",
                  borderRadius: 99,
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  background: deep ? c.blush : c.card,
                  color: c.ink,
                  border: `1.5px solid ${c.ink}`,
                }}
              >
                <span
                  style={{
                    width: 26,
                    height: 15,
                    borderRadius: 99,
                    border: `1.5px solid ${c.ink}`,
                    background: deep ? c.accent : c.clay,
                    display: "flex",
                    alignItems: "center",
                    padding: 1,
                    justifyContent: deep ? "flex-end" : "flex-start",
                  }}
                >
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      background: c.ink,
                      display: "block",
                    }}
                  />
                </span>
                Réflexion approfondie
              </button>

              <div style={{ flex: 1 }} />
              <span
                style={{ fontSize: 11.5, color: c.faint, fontFamily: f.mono }}
              >
                ⏎ envoyer
              </span>
              <HButton
                onClick={send}
                aria-label="Envoyer"
                style={{
                  width: 38,
                  height: 38,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: c.accent,
                  color: c.card,
                  border: `2px solid ${c.ink}`,
                  borderRadius: 11,
                  cursor: "pointer",
                  fontSize: 16,
                  lineHeight: 1,
                }}
                hover={{ background: c.accentHover }}
                active={{ transform: "translate(1px,1px)" }}
              >
                ↑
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
          <div
            onClick={() => setMemoryOpen(false)}
            style={{ flex: 1 }}
            aria-hidden
          />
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
              <div
                style={{ display: "flex", flexDirection: "column", gap: 3 }}
              >
                <span style={{ fontFamily: f.serif, fontSize: 22 }}>
                  Mémoire
                </span>
                <span style={{ fontSize: 12.5, color: c.faint }}>
                  Ce que PinAI retient d&apos;une conversation à l&apos;autre
                </span>
              </div>
              <HButton
                onClick={() => setMemoryOpen(false)}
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
                <span style={{ fontSize: 14, fontWeight: 500 }}>
                  Mémoire active
                </span>
                <span style={{ fontSize: 12.5, color: c.faint }}>
                  PinAI ajoute et corrige ces notes lui-même.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMemoryOn((v) => !v)}
                aria-pressed={memoryOn}
                aria-label="Activer la mémoire"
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
              {memories.map((note) => (
                <div
                  key={note.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: "14px 15px",
                    background: c.card,
                    border: `1.5px ${note.auto ? "solid" : "dashed"} ${line(
                      note.auto ? 0.35 : 0.45
                    )}`,
                    borderRadius: 12,
                  }}
                >
                  <textarea
                    value={note.text}
                    aria-label="Note de mémoire"
                    onChange={(e) => {
                      const v = e.target.value;
                      setMemories((prev) =>
                        prev.map((x) =>
                          x.id === note.id
                            ? {
                                ...x,
                                text: v,
                                meta: "Modifié par vous · à l'instant",
                              }
                            : x
                        )
                      );
                    }}
                    rows={Math.max(1, Math.ceil(note.text.length / 42))}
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
                      outline: "none",
                      resize: "none",
                      overflow: "hidden",
                    }}
                  />
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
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
                      onClick={() =>
                        setMemories((prev) =>
                          prev.filter((x) => x.id !== note.id)
                        )
                      }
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
                  Rien en mémoire pour l&apos;instant. PinAI ajoutera une note
                  quand vous lui direz quelque chose qui vaut la peine
                  d&apos;être retenu.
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
                  onChange={(e) => setNewMemory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addMemory();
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
                    outline: "none",
                  }}
                />
                <HButton
                  onClick={addMemory}
                  style={{
                    flex: "none",
                    padding: "10px 15px",
                    background: c.accent,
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
                onClick={() => setMemories([])}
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
      ) : null}
    </div>
  );
}
