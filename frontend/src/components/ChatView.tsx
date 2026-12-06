"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Markdown from "@/components/Markdown";
import PdfPanel from "@/components/PdfPanel";
import { useChat } from "@/context/ChatProvider";
import {
  cacheMessages,
  createConversation,
  getCachedMessages,
  getConversation,
  setFlash,
  streamMessage,
  takeFlash,
  type ChatMessage,
  type Source,
} from "@/lib/chat";
import { listDocuments, type DocumentItem } from "@/lib/documents";

const LABEL = "font-mono text-[11px] font-medium uppercase tracking-widest text-muted";

function MessageBlock({
  message,
  activeKey,
  onOpen,
}: {
  message: ChatMessage;
  activeKey: string | null;
  onOpen: (source: Source) => void;
}) {
  const sources = message.sources ?? [];
  const isUser = message.role === "user";

  return (
    <article className="border-b border-line py-6 last:border-b-0">
      <p className={LABEL}>{isUser ? "Vous" : "DocuMind"}</p>
      <div className="mt-2.5">
        {isUser ? (
          <p className="whitespace-pre-wrap text-[15px] leading-7">{message.content}</p>
        ) : message.pending && !message.content ? (
          <p className="text-[15px] text-muted">Recherche dans les documents…</p>
        ) : (
          <Markdown
            text={message.content}
            citeable={sources.map((s) => s.index)}
            onCite={(n) => {
              const source = sources.find((s) => s.index === n);
              if (source) onOpen(source);
            }}
          />
        )}
      </div>

      {message.stopped && (
        <p className="mt-2 font-mono text-xs text-muted">
          Génération interrompue. Cette réponse n&apos;est pas enregistrée.
        </p>
      )}

      {sources.length > 0 && (
        <div className="mt-5">
          <p className={LABEL}>Sources</p>
          <ul className="mt-2 divide-y divide-line rounded border border-line bg-panel">
            {sources.map((s) => {
              const key = `${message.id}-${s.index}`;
              return (
                <li key={key}>
                  <button
                    onClick={() => onOpen(s)}
                    className={`grid w-full grid-cols-[2.25rem_minmax(0,1fr)_auto_3rem] items-baseline gap-3 px-3 py-2 text-left text-sm hover:bg-paper ${
                      activeKey === key ? "bg-paper" : ""
                    }`}
                  >
                    <span className="font-mono text-xs text-accent">[{s.index}]</span>
                    <span className="truncate">{s.filename}</span>
                    <span className="font-mono text-xs text-muted">p. {s.page}</span>
                    <span
                      className="text-right font-mono text-xs text-muted"
                      title="Score de similarité"
                    >
                      {s.score.toFixed(2)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

export default function ChatView({ conversationId }: { conversationId: string | null }) {
  const router = useRouter();
  const chat = useChat();
  const cached = conversationId ? getCachedMessages(conversationId) : undefined;

  const [messages, setMessages] = useState<ChatMessage[]>(cached ?? []);
  const [loading, setLoading] = useState(conversationId !== null && cached === undefined);
  const [scopeCount, setScopeCount] = useState(0);
  const [error, setError] = useState<string | null>(
    conversationId ? (takeFlash(conversationId) ?? null) : null,
  );
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [docs, setDocs] = useState<DocumentItem[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<{ key: string; source: Source } | null>(null);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const streamingRef = useRef(false);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  messagesRef.current = messages;

  const title = conversationId
    ? (chat.conversations.find((c) => c.id === conversationId)?.title ?? "Conversation")
    : "Nouvelle conversation";

  // Historique d'une conversation existante.
  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    getConversation(conversationId)
      .then((c) => {
        if (cancelled) return;
        if (!streamingRef.current) setMessages(c.messages);
        setScopeCount(c.document_ids.length);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Conversation introuvable.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  // Documents interrogeables (nouvelle conversation uniquement).
  useEffect(() => {
    if (conversationId) return;
    listDocuments()
      .then((all) => {
        const ready = all.filter((d) => d.status === "ready");
        setDocs(ready);
        setSelected(new Set(ready.map((d) => d.id)));
      })
      .catch(() => setDocs([]));
  }, [conversationId]);

  // Suit le bas de la conversation, sauf si l'utilisateur a remonté la lecture.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || streaming || loading) return;
    if (!conversationId && (docs === null || selected.size === 0)) return;

    const previous = messagesRef.current;
    const stamp = Date.now();
    const userMsg: ChatMessage = { id: `u-${stamp}`, role: "user", content: text, sources: null };
    const draft: ChatMessage = {
      id: `a-${stamp}`,
      role: "assistant",
      content: "",
      sources: [],
      pending: true,
    };

    setInput("");
    setError(null);
    setStreaming(true);
    streamingRef.current = true;
    stickRef.current = true;
    setMessages([...previous, userMsg, draft]);

    const controller = new AbortController();
    abortRef.current = controller;
    let id = conversationId;

    if (!id) {
      try {
        const everything = docs !== null && selected.size === docs.length;
        id = (await createConversation(everything ? [] : Array.from(selected))).id;
      } catch {
        setError("Impossible de créer la conversation.");
        setMessages(previous);
        setInput(text);
        setStreaming(false);
        streamingRef.current = false;
        return;
      }
    }

    const result: { final: ChatMessage | null; error: string | null } = {
      final: null,
      error: null,
    };
    await streamMessage(
      id,
      text,
      {
        onToken: (t) =>
          setMessages((prev) =>
            prev.map((m) => (m.id === draft.id ? { ...m, content: m.content + t } : m)),
          ),
        onDone: (m) => {
          result.final = m;
          setMessages((prev) => prev.map((x) => (x.id === draft.id ? m : x)));
        },
        onError: (message) => {
          result.error = message;
          setMessages((prev) => prev.filter((x) => x.id !== draft.id));
        },
      },
      controller.signal,
    );

    if (controller.signal.aborted) {
      setMessages((prev) =>
        prev.map((x) => (x.id === draft.id ? { ...x, pending: false, stopped: true } : x)),
      );
    }
    if (result.error) setError(result.error);
    abortRef.current = null;
    setStreaming(false);
    streamingRef.current = false;
    await chat.refresh();

    if (!conversationId) {
      // Passe sur l'adresse dédiée de la conversation, sans écran vide.
      cacheMessages(id, result.final ? [...previous, userMsg, result.final] : [...previous, userMsg]);
      if (result.error) setFlash(id, result.error);
      router.replace(`/chat/${id}`);
    }
  }

  async function commitRename() {
    const next = titleDraft.trim();
    setEditing(false);
    if (conversationId && next && next !== title) {
      try {
        await chat.rename(conversationId, next);
      } catch {
        setError("Le renommage a échoué.");
      }
    }
  }

  async function removeConversation() {
    if (!conversationId || !confirm("Supprimer cette conversation ?")) return;
    try {
      await chat.remove(conversationId);
      router.push("/chat");
    } catch {
      setError("La suppression a échoué.");
    }
  }

  const noDocuments = !conversationId && docs !== null && docs.length === 0;
  const allSelected = docs !== null && selected.size === docs.length;
  const canSend =
    input.trim().length > 0 &&
    !streaming &&
    !loading &&
    (conversationId !== null || (docs !== null && selected.size > 0));

  return (
    <div className="flex h-full min-h-0">
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-line px-5">
          {editing ? (
            <input
              autoFocus
              value={titleDraft}
              maxLength={120}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setEditing(false);
              }}
              aria-label="Titre de la conversation"
              className="min-w-0 flex-1 rounded border border-line bg-paper px-2 py-1 text-sm"
            />
          ) : (
            <h1 className="min-w-0 truncate text-sm font-medium">
              {title}
              {conversationId && (
                <span className="ml-3 font-mono text-xs font-normal text-muted">
                  {scopeCount === 0
                    ? "tous les documents"
                    : `${scopeCount} document${scopeCount > 1 ? "s" : ""}`}
                </span>
              )}
            </h1>
          )}
          {conversationId && !editing && (
            <div className="flex shrink-0 gap-2 text-sm">
              <button
                onClick={() => {
                  setTitleDraft(title);
                  setEditing(true);
                }}
                className="rounded border border-line px-2.5 py-1 font-medium"
              >
                Renommer
              </button>
              <button
                onClick={removeConversation}
                className="rounded border border-line px-2.5 py-1 font-medium"
              >
                Supprimer
              </button>
            </div>
          )}
        </header>

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto w-full max-w-3xl px-5">
            {loading ? (
              <p className="py-10 text-sm text-muted">Chargement de la conversation…</p>
            ) : messages.length === 0 ? (
              <div className="py-12">
                <h2 className="text-xl font-semibold tracking-tight">Interroger vos documents</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                  Les réponses sont construites uniquement à partir des documents sélectionnés.
                  Chaque affirmation renvoie à sa source : document et page.
                </p>

                {conversationId ? null : docs === null ? (
                  <p className="mt-8 text-sm text-muted">Chargement des documents…</p>
                ) : noDocuments ? (
                  <p className="mt-8 text-sm">
                    Aucun document n&apos;est prêt.{" "}
                    <Link href="/dashboard" className="font-medium text-accent underline">
                      Importer un PDF
                    </Link>
                  </p>
                ) : (
                  <fieldset className="mt-8">
                    <legend className={LABEL}>Périmètre de recherche</legend>
                    <div className="mt-2 flex items-center justify-between text-xs text-muted">
                      <span className="font-mono">
                        {selected.size} sur {docs.length} sélectionné{selected.size > 1 ? "s" : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelected(allSelected ? new Set() : new Set(docs.map((d) => d.id)))
                        }
                        className="font-medium text-accent hover:underline"
                      >
                        {allSelected ? "Tout désélectionner" : "Tout sélectionner"}
                      </button>
                    </div>
                    <ul className="mt-2 divide-y divide-line rounded border border-line bg-panel">
                      {docs.map((d) => (
                        <li key={d.id}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm">
                            <input
                              type="checkbox"
                              checked={selected.has(d.id)}
                              onChange={() =>
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(d.id)) next.delete(d.id);
                                  else next.add(d.id);
                                  return next;
                                })
                              }
                              style={{ accentColor: "rgb(var(--accent))" }}
                              className="h-4 w-4"
                            />
                            <span className="min-w-0 flex-1 truncate">{d.filename}</span>
                            <span className="font-mono text-xs text-muted">
                              {d.page_count ?? 0} p.
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                )}
              </div>
            ) : (
              messages.map((m) => (
                <MessageBlock
                  key={m.id}
                  message={m}
                  activeKey={active?.key ?? null}
                  onOpen={(source) => setActive({ key: `${m.id}-${source.index}`, source })}
                />
              ))
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-line bg-panel">
          <div className="mx-auto w-full max-w-3xl px-5 py-4">
            {error && (
              <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-400">
                {error}
              </p>
            )}
            <div className="flex items-end gap-3 rounded border border-line bg-paper p-2 focus-within:border-accent">
              <textarea
                rows={1}
                value={input}
                disabled={noDocuments}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Posez une question sur vos documents"
                aria-label="Votre question"
                className="max-h-40 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] outline-none"
              />
              {streaming ? (
                <button
                  onClick={() => abortRef.current?.abort()}
                  className="rounded border border-line bg-panel px-4 py-2 text-sm font-medium"
                >
                  Arrêter
                </button>
              ) : (
                <button
                  onClick={send}
                  disabled={!canSend}
                  className="rounded bg-accent px-4 py-2 text-sm font-medium text-panel disabled:opacity-40"
                >
                  Envoyer
                </button>
              )}
            </div>
            <p className="mt-2 font-mono text-[11px] text-muted">
              Entrée : envoyer · Maj + Entrée : nouvelle ligne
            </p>
          </div>
        </div>
      </section>

      {active && <PdfPanel source={active.source} onClose={() => setActive(null)} />}
    </div>
  );
}
