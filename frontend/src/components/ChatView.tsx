"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DocTag } from "@/components/DocTag";
import { IconCheck, IconEdit, IconSend, IconStop, IconTrash } from "@/components/Icons";
import { Logo } from "@/components/Logo";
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
import { docCode, docColor, solid } from "@/lib/docs";
import type { DocumentItem } from "@/lib/documents";

const IDEAS = [
  "Résume ce document en 5 points",
  "Quelles sont les définitions importantes ?",
  "Quels sont les chiffres et les dates clés ?",
];

function SourceChip({
  source: s,
  active,
  onOpen,
}: {
  source: Source;
  active: boolean;
  onOpen: (source: Source) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(s)}
      title={`${s.filename}, page ${s.page} (similarité ${s.score.toFixed(2)})`}
      className={`inline-flex items-center gap-2 rounded-full border bg-white py-1 pl-1 pr-3 text-xs font-semibold shadow-sm transition hover:-translate-y-px hover:shadow ${
        active ? "border-accent ring-2 ring-accent/25" : "border-slate-200"
      }`}
    >
      <span
        className="grid h-5 w-5 place-items-center rounded-full font-mono text-[10px] font-bold text-white"
        style={{ backgroundColor: solid(docColor(s.document_id)) }}
      >
        {s.index}
      </span>
      <span className="max-w-[9rem] truncate">{docCode(s.filename)}</span>
      <span className="font-mono font-medium text-slate-500">p. {s.page}</span>
    </button>
  );
}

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

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-[#3F6FFF] to-[#2152E6] px-4 py-3 text-[15px] leading-relaxed text-white shadow-glow">
          {message.content}
        </p>
      </div>
    );
  }

  const colors: Record<number, number> = {};
  for (const s of sources) colors[s.index] = docColor(s.document_id);

  return (
    <div className="flex gap-3">
      <div className="shrink-0 pt-0.5">
        <Logo size={34} />
      </div>
      <div className="card min-w-0 flex-1 px-5 py-4">
        {message.pending && !message.content ? (
          <div className="animate-pulse space-y-2.5 py-1" aria-label="Recherche dans les documents">
            <div className="h-3 w-11/12 rounded-full bg-slate-200" />
            <div className="h-3 w-4/5 rounded-full bg-slate-200" />
            <div className="h-3 w-2/3 rounded-full bg-slate-200" />
            <p className="pt-1 text-xs font-semibold text-slate-400">Recherche dans vos documents</p>
          </div>
        ) : (
          <>
            <Markdown
              text={message.content}
              colors={colors}
              onCite={(index) => {
                const source = sources.find((s) => s.index === index);
                if (source) onOpen(source);
              }}
            />
            {message.pending && <span className="caret" aria-hidden="true" />}
          </>
        )}

        {message.stopped && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            Génération interrompue. Cette réponse n&apos;est pas enregistrée.
          </p>
        )}

        {sources.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Sources
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {sources.map((s) => (
                <SourceChip
                  key={s.index}
                  source={s}
                  active={activeKey === `${message.id}-${s.index}`}
                  onOpen={onOpen}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatView({ conversationId }: { conversationId: string | null }) {
  const router = useRouter();
  const chat = useChat();
  const cached = conversationId ? getCachedMessages(conversationId) : undefined;

  const [messages, setMessages] = useState<ChatMessage[]>(cached ?? []);
  const [loading, setLoading] = useState(conversationId !== null && cached === undefined);
  const [error, setError] = useState<string | null>(
    conversationId ? (takeFlash(conversationId) ?? null) : null,
  );
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [active, setActive] = useState<{ key: string; source: Source } | null>(null);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const streamingRef = useRef(false);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stickRef = useRef(true);
  messagesRef.current = messages;

  const readyDocs: DocumentItem[] = chat.documents.filter((d) => d.status === "ready");
  const meta = conversationId ? chat.conversations.find((c) => c.id === conversationId) : undefined;
  const title = conversationId ? (meta?.title ?? "Conversation") : "Nouvelle conversation";

  // Périmètre par défaut : tous les documents, ou celui demandé via ?doc=
  useEffect(() => {
    if (conversationId || selected !== null || chat.documents.length === 0) return;
    const wanted = new URLSearchParams(window.location.search).get("doc");
    const ready = chat.documents.filter((d) => d.status === "ready");
    const only = ready.find((d) => d.id === wanted);
    setSelected(new Set(only ? [only.id] : ready.map((d) => d.id)));
  }, [conversationId, selected, chat.documents]);

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    getConversation(conversationId)
      .then((c) => {
        if (cancelled) return;
        if (!streamingRef.current) setMessages(c.messages);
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

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const selectedCount = selected?.size ?? 0;
  const noDocuments = !conversationId && chat.documents.length > 0 && readyDocs.length === 0;
  const canSend =
    input.trim().length > 0 &&
    !streaming &&
    !loading &&
    (conversationId !== null || selectedCount > 0);

  async function send() {
    const text = input.trim();
    if (!canSend || !text) return;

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
    if (inputRef.current) inputRef.current.style.height = "auto";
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
        const everything = selectedCount === readyDocs.length;
        id = (await createConversation(everything ? [] : Array.from(selected ?? []))).id;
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
    if (!conversationId) return;
    try {
      await chat.remove(conversationId);
      router.push("/chat");
    } catch {
      setConfirmDelete(false);
      setError("La suppression a échoué.");
    }
  }

  const scopeIds = meta?.document_ids ?? [];

  return (
    <div className="flex h-full min-h-0">
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-slate-200/70 bg-white/80 px-6 py-3 backdrop-blur">
          <div className="flex items-center justify-between gap-4">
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
                className="input min-w-0 flex-1 !py-2"
              />
            ) : (
              <h1 className="min-w-0 truncate text-[18px] font-extrabold tracking-tight">{title}</h1>
            )}
            {conversationId && !editing && (
              <div className="flex shrink-0 items-center gap-2">
                {confirmDelete ? (
                  <>
                    <span className="hidden text-xs font-semibold text-red-600 sm:inline">
                      Supprimer définitivement ?
                    </span>
                    <button onClick={removeConversation} className="btn btn-sm bg-red-600 text-white hover:bg-red-700">
                      Confirmer
                    </button>
                    <button onClick={() => setConfirmDelete(false)} className="btn-secondary btn-sm">
                      Annuler
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        setTitleDraft(title);
                        setEditing(true);
                      }}
                      className="btn-secondary btn-sm"
                    >
                      <IconEdit size={15} />
                      <span className="hidden sm:inline">Renommer</span>
                    </button>
                    <button onClick={() => setConfirmDelete(true)} className="btn-danger btn-sm">
                      <IconTrash size={15} />
                      <span className="hidden sm:inline">Supprimer</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          {conversationId && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Documents
              </span>
              {scopeIds.length === 0 ? (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  Tous les documents
                </span>
              ) : (
                scopeIds.flatMap((id) => {
                  const doc = chat.docById.get(id);
                  return doc
                    ? [<DocTag key={id} id={id} filename={doc.filename} full className="max-w-[16rem]" />]
                    : [];
                })
              )}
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
          <div className="mx-auto w-full max-w-3xl px-5 py-8">
            {loading ? (
              <p className="text-sm text-slate-500">Chargement de la conversation…</p>
            ) : messages.length === 0 && conversationId ? (
              <p className="card px-5 py-4 text-sm text-slate-600">
                Cette conversation est vide. Posez votre première question ci-dessous.
              </p>
            ) : messages.length === 0 ? (
              <div>
                <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0B1228_0%,#1B3A9E_58%,#1698B8_100%)] p-8 text-white shadow-lift sm:p-10">
                  <div className="pointer-events-none absolute -right-10 -top-12 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
                  <div className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-cyan-300/25 blur-3xl" />
                  <div className="relative">
                    <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
                      Réponses sourcées
                    </span>
                    <h2 className="mt-4 max-w-lg text-[30px] font-extrabold leading-[1.12] tracking-tight sm:text-[36px]">
                      Posez une question à vos documents
                    </h2>
                    <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/80">
                      Chaque réponse cite le document et la page d&apos;où elle vient. Un clic sur
                      une source ouvre le PDF au bon endroit.
                    </p>
                    <ol className="mt-7 grid gap-3 sm:grid-cols-3">
                      {[
                        ["1", "Choisissez", "les documents à interroger"],
                        ["2", "Posez", "votre question en langage naturel"],
                        ["3", "Vérifiez", "la source citée en un clic"],
                      ].map(([num, name, text]) => (
                        <li
                          key={num}
                          className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur"
                        >
                          <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-xs font-extrabold text-[#1B3A9E]">
                            {num}
                          </span>
                          <p className="mt-3 text-sm font-bold">{name}</p>
                          <p className="mt-0.5 text-xs leading-5 text-white/75">{text}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {chat.documents.length === 0 ? (
                  <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <p className="text-sm text-slate-600">Vous n&apos;avez pas encore de document.</p>
                    <Link href="/dashboard" className="btn-primary btn-sm">
                      Importer un PDF
                    </Link>
                  </div>
                ) : noDocuments ? (
                  <p className="card mt-6 px-5 py-4 text-sm text-slate-600">
                    Vos documents sont en cours d&apos;indexation. Revenez dans un instant.
                  </p>
                ) : (
                  <>
                    <div className="mt-8 flex items-end justify-between">
                      <h3 className="text-[15px] font-extrabold">Documents à interroger</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setSelected(
                            selectedCount === readyDocs.length
                              ? new Set()
                              : new Set(readyDocs.map((d) => d.id)),
                          )
                        }
                        className="text-[13px] font-bold text-accent hover:underline"
                      >
                        {selectedCount === readyDocs.length ? "Tout désélectionner" : "Tout sélectionner"}
                      </button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {readyDocs.map((d) => {
                        const on = selected?.has(d.id) ?? false;
                        return (
                          <label
                            key={d.id}
                            className={`relative flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-3.5 shadow-soft transition hover:shadow-lift focus-within:ring-2 focus-within:ring-accent/40 ${
                              on ? "border-accent ring-2 ring-accent/20" : "border-slate-200"
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={on}
                              onChange={() =>
                                setSelected((prev) => {
                                  const next = new Set(prev ?? []);
                                  if (next.has(d.id)) next.delete(d.id);
                                  else next.add(d.id);
                                  return next;
                                })
                              }
                            />
                            <span
                              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl font-mono text-xs font-bold text-white"
                              style={{ backgroundColor: solid(docColor(d.id)) }}
                            >
                              {docCode(d.filename)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold" title={d.filename}>
                                {d.filename}
                              </span>
                              <span className="block text-xs text-slate-500">
                                {d.page_count ?? 0} pages
                              </span>
                            </span>
                            <span
                              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition ${
                                on
                                  ? "border-accent bg-accent text-white"
                                  : "border-slate-300 text-transparent"
                              }`}
                            >
                              <IconCheck size={14} />
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <h3 className="mt-8 text-[15px] font-extrabold">Idées de questions</h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {IDEAS.map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => {
                            setInput(idea);
                            inputRef.current?.focus();
                          }}
                          className="rounded-full border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 shadow-sm transition hover:-translate-y-px hover:border-accent hover:text-accent hover:shadow"
                        >
                          {idea}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {messages.map((m) => (
                  <MessageBlock
                    key={m.id}
                    message={m}
                    activeKey={active?.key ?? null}
                    onOpen={(source) => setActive({ key: `${m.id}-${source.index}`, source })}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-4 pb-4 pt-1">
          <div className="mx-auto w-full max-w-3xl">
            {error && (
              <p
                role="alert"
                className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {error}
              </p>
            )}
            <div className="card flex items-end gap-2 p-2 shadow-lift focus-within:ring-4 focus-within:ring-accent/15">
              <textarea
                ref={inputRef}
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
                className="max-h-40 min-h-[2.75rem] flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-slate-400"
              />
              {streaming ? (
                <button
                  onClick={() => abortRef.current?.abort()}
                  aria-label="Arrêter la réponse"
                  title="Arrêter"
                  className="btn-secondary h-11 w-11 !p-0"
                >
                  <IconStop size={18} />
                </button>
              ) : (
                <button
                  onClick={send}
                  disabled={!canSend}
                  aria-label="Envoyer"
                  title="Envoyer"
                  className="btn-primary h-11 w-11 !p-0"
                >
                  <IconSend size={20} />
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] font-medium text-slate-400">
              Entrée pour envoyer · Maj + Entrée pour un saut de ligne
            </p>
          </div>
        </div>
      </section>

      {active && <PdfPanel source={active.source} onClose={() => setActive(null)} />}
    </div>
  );
}
