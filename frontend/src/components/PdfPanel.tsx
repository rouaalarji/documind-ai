"use client";

import { useEffect, useState } from "react";
import { DocTag } from "@/components/DocTag";
import { IconChevronLeft, IconChevronRight, IconClose, IconExternal } from "@/components/Icons";
import { useChat } from "@/context/ChatProvider";
import type { Source } from "@/lib/chat";
import { docColor, solid } from "@/lib/docs";
import { getPdfUrl } from "@/lib/pdf";

export default function PdfPanel({ source, onClose }: { source: Source; onClose: () => void }) {
  const { docById } = useChat();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(source.page);
  const color = docColor(source.document_id);
  const total = docById.get(source.document_id)?.page_count ?? null;

  useEffect(() => {
    setPage(source.page);
  }, [source.document_id, source.page, source.index]);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    setFailed(false);
    getPdfUrl(source.document_id)
      .then((u) => {
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [source.document_id]);

  const src = url ? `${url}#page=${page}&view=FitH` : null;

  return (
    <aside
      aria-label="Document source"
      className="fixed inset-0 z-40 flex flex-col bg-white lg:static lg:z-auto lg:w-[46%] lg:max-w-2xl lg:shrink-0 lg:border-l lg:border-slate-200 lg:shadow-lift"
    >
      <div className="h-1.5 shrink-0" style={{ backgroundColor: solid(color) }} />

      <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <DocTag id={source.document_id} filename={source.filename} />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold" title={source.filename}>
              {source.filename}
            </p>
            <p className="text-xs font-medium text-slate-500">
              Source {source.index} · similarité {source.score.toFixed(2)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {src && (
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary btn-sm"
              title="Ouvrir dans un nouvel onglet"
            >
              <IconExternal size={15} />
              <span className="hidden sm:inline">Ouvrir</span>
            </a>
          )}
          <button
            onClick={onClose}
            aria-label="Fermer le document"
            title="Fermer"
            className="btn-secondary btn-sm !px-2"
          >
            <IconClose size={16} />
          </button>
        </div>
      </header>

      <div className="mx-5 shrink-0 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-700">
          Passage cité · page {source.page}
        </p>
        <p className="mt-1.5 max-h-28 overflow-y-auto whitespace-pre-wrap text-[13px] leading-6 text-slate-800">
          {source.text}
        </p>
      </div>

      <div className="mx-5 mt-3 flex shrink-0 items-center justify-between">
        <p className="text-xs font-semibold text-slate-500">Document complet</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Page précédente"
            className="btn-secondary btn-sm !px-2"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <IconChevronLeft size={16} />
          </button>
          <span className="min-w-16 text-center font-mono text-xs font-semibold">
            {page}
            {total ? ` / ${total}` : ""}
          </span>
          <button
            type="button"
            aria-label="Page suivante"
            className="btn-secondary btn-sm !px-2"
            disabled={total !== null && page >= total}
            onClick={() => setPage((p) => p + 1)}
          >
            <IconChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="m-5 mt-3 min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        {failed ? (
          <p role="alert" className="p-4 text-sm font-medium text-red-700">
            Impossible d&apos;ouvrir ce document.
          </p>
        ) : !src ? (
          <p className="p-4 text-sm text-slate-500">Chargement du document…</p>
        ) : (
          <iframe
            key={`${source.document_id}-${page}-${source.index}`}
            src={src}
            title={`${source.filename}, page ${page}`}
            className="h-full w-full"
          />
        )}
      </div>
    </aside>
  );
}
