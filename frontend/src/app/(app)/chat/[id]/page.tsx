"use client";

import ChatView from "@/components/ChatView";

export default function ConversationPage({ params }: { params: { id: string } }) {
  return <ChatView key={params.id} conversationId={params.id} />;
}
