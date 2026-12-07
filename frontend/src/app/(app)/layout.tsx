"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";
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
    return (
      <div className="grid h-dvh place-items-center">
        <div className="flex flex-col items-center gap-4">
          <Logo size={44} />
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-accent" />
        </div>
      </div>
    );
  }

  return (
    <ChatProvider>
      <Shell>{children}</Shell>
    </ChatProvider>
  );
}
