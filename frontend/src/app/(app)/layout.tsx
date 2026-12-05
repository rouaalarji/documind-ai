"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthProvider";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return <div className="p-8 text-sm text-muted">Chargement…</div>;
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-line bg-panel px-6 py-3">
        <span className="font-semibold tracking-tight">DocuMind AI</span>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted">{user.email}</span>
          <button
            onClick={async () => {
              await signOut();
              router.replace("/login");
            }}
            className="rounded-md border border-line px-3 py-1.5 font-medium"
          >
            Se déconnecter
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}
