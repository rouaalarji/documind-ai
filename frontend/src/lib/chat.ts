import { API_URL, apiFetch, getAccessToken, refreshSession } from "./api";

export interface Source {
  index: number;
  document_id: string;
  filename: string;
  page: number;
  text: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: Source[] | null;
  created_at?: string;
  pending?: boolean;
  stopped?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  document_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail extends Conversation {
  messages: ChatMessage[];
}

export const listConversations = () => apiFetch<Conversation[]>("/conversations");

export const getConversation = (id: string) =>
  apiFetch<ConversationDetail>(`/conversations/${id}`);

export const createConversation = (documentIds: string[]) =>
  apiFetch<Conversation>("/conversations", {
    method: "POST",
    body: JSON.stringify(documentIds.length ? { document_ids: documentIds } : {}),
  });

export const renameConversation = (id: string, title: string) =>
  apiFetch<Conversation>(`/conversations/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });

export const deleteConversation = (id: string) =>
  apiFetch<void>(`/conversations/${id}`, { method: "DELETE" });

// Mémoire de session : évite un écran vide quand on passe de /chat à /chat/[id].
const messageCache = new Map<string, ChatMessage[]>();
const flash = new Map<string, string>();

export const cacheMessages = (id: string, messages: ChatMessage[]) =>
  void messageCache.set(id, messages);
export const getCachedMessages = (id: string) => messageCache.get(id);
export const setFlash = (id: string, message: string) => void flash.set(id, message);
export function takeFlash(id: string): string | undefined {
  const message = flash.get(id);
  flash.delete(id);
  return message;
}

export interface StreamHandlers {
  onToken: (text: string) => void;
  onDone: (message: ChatMessage) => void;
  onError: (message: string) => void;
}

interface SseEvent {
  event: string;
  data: Record<string, unknown>;
}

function parseBlock(block: string): SseEvent | null {
  let event = "message";
  let data = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  if (!data) return null;
  try {
    return { event, data: JSON.parse(data) };
  } catch {
    return null;
  }
}

/** Retourne true quand l'événement termine le flux (done ou error). */
function dispatch(evt: SseEvent, h: StreamHandlers): boolean {
  if (evt.event === "token") {
    h.onToken(String(evt.data.text ?? ""));
    return false;
  }
  if (evt.event === "done") {
    h.onDone(evt.data as unknown as ChatMessage);
    return true;
  }
  if (evt.event === "error") {
    h.onError(String(evt.data.message ?? "Une erreur est survenue."));
    return true;
  }
  return false;
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
  } catch {
    /* corps non JSON */
  }
  return res.status === 404 ? "Conversation introuvable." : "Une erreur est survenue.";
}

/** Envoie une question et lit la réponse en flux (SSE sur un POST, donc via fetch). */
export async function streamMessage(
  conversationId: string,
  content: string,
  handlers: StreamHandlers,
  signal: AbortSignal,
): Promise<void> {
  const send = () => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${API_URL}/conversations/${conversationId}/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({ content, stream: true }),
      credentials: "include",
      signal,
    });
  };

  try {
    let res = await send();
    if (res.status === 401 && (await refreshSession())) res = await send();
    if (!res.ok || !res.body) {
      handlers.onError(await errorMessage(res));
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;

    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let end = buffer.indexOf("\n\n");
      while (end !== -1) {
        const parsed = parseBlock(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        if (parsed && dispatch(parsed, handlers)) finished = true;
        end = buffer.indexOf("\n\n");
      }
    }
    if (!finished) handlers.onError("La réponse a été interrompue.");
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
    handlers.onError("Connexion au serveur impossible.");
  }
}
