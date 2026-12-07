"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DocSquare, DocTag } from "@/components/DocTag";
import { IconChat, IconFiles, IconLogout, IconMenu, IconPlus, IconTrash } from "@/components/Icons";
import { Wordmark } from "@/components/Logo";
import { useAuth } from "@/context/AuthProvider";
import { useChat } from "@/context/ChatProvider";
import { docCode } from "@/lib/docs";

function NavLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  children: string;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
        active ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/6 hover:text-white"
      }`}
    >
      <span className={active ? "text-cyan-300" : "text-slate-400"}>{icon}</span>
      {children}
    </Link>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const { conversations, documents, docById, remove, refreshDocuments } = useChat();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    setOpen(false);
    refreshDocuments();
  }, [pathname, refreshDocuments]);

  const activeId = /^\/chat\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const readyDocs = documents.filter((d) => d.status === "ready");
  // Une conversation sans périmètre explicite interroge tous les documents : elle reste visible.
  const visible = conversations.filter(
    (c) => !filter || c.document_ids.length === 0 || c.document_ids.includes(filter),
  );

  async function confirmDelete(id: string) {
    setConfirmId(null);
    try {
      await remove(id);
      if (id === activeId) router.push("/chat");
    } catch {
      /* la conversation reste dans la liste */
    }
  }

  const initial = (user?.email ?? "?").charAt(0).toUpperCase();

  return (
    <div className="flex h-dvh overflow-hidden">
      {open && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/50 backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[18rem] flex-col bg-[linear-gradient(180deg,#0B1228_0%,#101C42_100%)] text-slate-200 shadow-lift md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 pb-2 pt-6">
          <Wordmark light />
        </div>

        <div className="px-4 pt-4">
          <Link href="/chat" className="btn-primary w-full">
            <IconPlus size={18} />
            Nouvelle conversation
          </Link>
        </div>

        <nav aria-label="Navigation principale" className="space-y-1 px-3 pt-4">
          <NavLink href="/dashboard" active={pathname.startsWith("/dashboard")} icon={<IconFiles />}>
            Mes documents
          </NavLink>
          <NavLink href="/chat" active={pathname === "/chat"} icon={<IconChat />}>
            Poser une question
          </NavLink>
        </nav>

        <div className="mt-6 flex items-center justify-between px-5 pb-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Historique
          </p>
          <p className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-300">
            {visible.length}
          </p>
        </div>

        {readyDocs.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-4 pb-3">
            {readyDocs.map((d) => {
              const on = filter === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={on}
                  title={`Filtrer : ${d.filename}`}
                  onClick={() => setFilter(on ? null : d.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                    on
                      ? "bg-white/20 text-white ring-1 ring-white/40"
                      : "bg-white/6 text-slate-300 hover:bg-white/12"
                  }`}
                >
                  <DocSquare id={d.id} />
                  {docCode(d.filename)}
                </button>
              );
            })}
          </div>
        )}

        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {visible.length === 0 && (
            <li className="px-3 py-3 text-sm text-slate-400">
              {filter ? "Aucune conversation pour ce document." : "Aucune conversation pour le moment."}
            </li>
          )}
          {visible.map((c) => {
            const scoped = c.document_ids.flatMap((id) => {
              const doc = docById.get(id);
              return doc ? [doc] : [];
            });
            const isActive = c.id === activeId;
            return (
              <li key={c.id} className="group relative">
                <Link
                  href={`/chat/${c.id}`}
                  className={`block rounded-xl px-3 py-2.5 transition ${
                    isActive ? "bg-white/12 ring-1 ring-white/10" : "hover:bg-white/6"
                  }`}
                >
                  <span
                    className={`block truncate pr-7 text-[13.5px] ${
                      isActive ? "font-bold text-white" : "font-semibold text-slate-200"
                    }`}
                  >
                    {c.title}
                  </span>
                  <span className="mt-2 flex items-center gap-1.5">
                    {c.document_ids.length === 0 ? (
                      <span className="rounded-md bg-white/10 px-1.5 py-1 font-mono text-[10px] font-bold leading-none text-slate-300">
                        TOUS
                      </span>
                    ) : (
                      <>
                        {scoped.slice(0, 3).map((d) => (
                          <DocTag key={d.id} id={d.id} filename={d.filename} />
                        ))}
                        {scoped.length > 3 && (
                          <span className="font-mono text-[10px] text-slate-400">
                            +{scoped.length - 3}
                          </span>
                        )}
                      </>
                    )}
                    <span className="ml-auto font-mono text-[10px] text-slate-400">
                      {new Date(c.updated_at).toLocaleDateString("fr-FR", {
                        day: "2-digit",
                        month: "2-digit",
                      })}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmId(c.id)}
                  aria-label={`Supprimer la conversation ${c.title}`}
                  title="Supprimer"
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg text-slate-400 opacity-0 transition hover:bg-red-500/20 hover:text-red-300 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  <IconTrash size={15} />
                </button>
                {confirmId === c.id && (
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-red-500/15 px-3 py-2 text-xs ring-1 ring-red-400/30">
                    <span className="text-red-100">Supprimer cette conversation ?</span>
                    <span className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => confirmDelete(c.id)}
                        className="rounded-md bg-red-500 px-2 py-1 font-bold text-white hover:bg-red-400"
                      >
                        Oui
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="rounded-md bg-white/10 px-2 py-1 font-bold text-white hover:bg-white/20"
                      >
                        Non
                      </button>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-3 border-t border-white/10 px-4 py-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#4F7CFF] to-[#14B8D4] text-sm font-extrabold text-white">
            {initial}
          </span>
          <p className="min-w-0 flex-1 truncate text-xs text-slate-300" title={user?.email}>
            {user?.email}
          </p>
          <button
            onClick={async () => {
              await signOut();
              router.replace("/login");
            }}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <IconLogout size={18} />
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between bg-[#0B1228] px-4 md:hidden">
          <Wordmark light />
          <button
            onClick={() => setOpen(true)}
            aria-label="Ouvrir le menu"
            className="grid h-10 w-10 place-items-center rounded-lg bg-white/10 text-white"
          >
            <IconMenu size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
