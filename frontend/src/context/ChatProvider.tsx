"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  deleteConversation,
  listConversations,
  renameConversation,
  type Conversation,
} from "@/lib/chat";
import { listDocuments, type DocumentItem } from "@/lib/documents";

interface ChatState {
  conversations: Conversation[];
  documents: DocumentItem[];
  docById: Map<string, DocumentItem>;
  refresh: () => Promise<void>;
  refreshDocuments: () => Promise<void>;
  rename: (id: string, title: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

const ChatContext = createContext<ChatState | null>(null);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);

  const refresh = useCallback(async () => {
    try {
      setConversations(await listConversations());
    } catch {
      /* la liste reste celle affichée */
    }
  }, []);

  const refreshDocuments = useCallback(async () => {
    try {
      setDocuments(await listDocuments());
    } catch {
      /* idem */
    }
  }, []);

  useEffect(() => {
    refresh();
    refreshDocuments();
  }, [refresh, refreshDocuments]);

  const rename = useCallback(
    async (id: string, title: string) => {
      await renameConversation(id, title);
      await refresh();
    },
    [refresh],
  );

  const remove = useCallback(async (id: string) => {
    await deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const docById = useMemo(() => new Map(documents.map((d) => [d.id, d])), [documents]);

  return (
    <ChatContext.Provider
      value={{ conversations, documents, docById, refresh, refreshDocuments, rename, remove }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatState {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used inside ChatProvider");
  return ctx;
}
