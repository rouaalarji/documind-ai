"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthProvider";
import { useChat } from "@/context/ChatProvider";

function NavLink({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      className={`block border-l-2 px-4 py-2 text-sm ${
        active ? "border-accent bg-paper font-medium" : "border-transparent text-muted hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { conversations } = useChat();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const activeId = /^\/chat\/([^/]+)/.exec(pathname)?.[1] ?? null;

  return (
    <div className="flex h-dvh overflow-hidden">
      {open && (
        <div
          className="fixed inset-0 z-20 bg-ink/40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-line bg-panel md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-4 py-4">
          <span className="text-[15px] font-semibold tracking-tight">DocuMind</span>
        </div>

        <nav aria-label="Navigation principale">
          <NavLink href="/dashboard" active={pathname.startsWith("/dashboard")}>
            Documents
          </NavLink>
          <NavLink href="/chat" active={pathname === "/chat"}>
            Nouvelle conversation
          </NavLink>
        </nav>

        <p className="mt-5 px-4 pb-2 font-mono text-[11px] font-medium uppercase tracking-widest text-muted">
          Historique
        </p>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {conversations.length === 0 && (
            <li className="px-4 py-2 text-sm text-muted">Aucune conversation.</li>
          )}
          {conversations.map((c) => (
            <li key={c.id}>
              <Link
                href={`/chat/${c.id}`}
                className={`flex items-baseline justify-between gap-3 border-l-2 px-4 py-2 text-sm ${
                  c.id === activeId
                    ? "border-accent bg-paper font-medium"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <span className="min-w-0 truncate">{c.title}</span>
                <span className="shrink-0 font-mono text-[11px]">
                  {new Date(c.updated_at).toLocaleDateString("fr-FR", {
                    day: "2-digit",
                    month: "2-digit",
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="border-t border-line px-4 py-3">
          <p className="truncate text-xs text-muted">{user?.email}</p>
          <button
            onClick={async () => {
              await signOut();
              router.replace("/login");
            }}
            className="mt-2 text-sm font-medium hover:underline"
          >
            Se déconnecter
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-panel px-4 md:hidden">
          <span className="text-[15px] font-semibold tracking-tight">DocuMind</span>
          <button
            onClick={() => setOpen(true)}
            className="rounded border border-line px-2.5 py-1 text-sm font-medium"
          >
            Menu
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
