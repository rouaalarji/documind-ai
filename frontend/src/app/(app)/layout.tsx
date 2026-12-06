"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Shell from "@/components/Shell";
import { useAuth } from "@/context/AuthProvider";
import { ChatProvider } from "@/context/ChatProvider";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return <div className="p-8 text-sm text-muted">Chargement…</div>;
  }

  return (
    <ChatProvider>
      <Shell>{children}</Shell>
    </ChatProvider>
  );
}
