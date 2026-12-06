"use client";

import { useEffect, useState } from "react";
import type { Source } from "@/lib/chat";
import { getPdfUrl } from "@/lib/pdf";

export default function PdfPanel({ source, onClose }: { source: Source; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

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

  const src = url ? `${url}#page=${source.page}&view=FitH` : null;

  return (
    <aside
      aria-label="Document source"
      className="fixed inset-0 z-40 flex flex-col bg-panel lg:static lg:z-auto lg:w-[46%] lg:max-w-2xl lg:shrink-0 lg:border-l lg:border-line"
    >
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <p className="min-w-0 truncate text-sm">
          <span className="font-mono text-accent">[{source.index}]</span>{" "}
          <span className="font-medium">{source.filename}</span>
          <span className="font-mono text-muted"> · page {source.page}</span>
        </p>
        <div className="flex shrink-0 items-center gap-2 text-sm">
          {src && (
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              className="rounded border border-line px-2.5 py-1 font-medium"
            >
              Nouvel onglet
            </a>
          )}
          <button onClick={onClose} className="rounded border border-line px-2.5 py-1 font-medium">
            Fermer
          </button>
        </div>
      </header>

      <div className="max-h-36 shrink-0 overflow-y-auto border-b border-line bg-paper px-4 py-3">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted">
          Extrait cité
        </p>
        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5">{source.text}</p>
      </div>

      <div className="min-h-0 flex-1">
        {failed ? (
          <p role="alert" className="p-4 text-sm text-red-700 dark:text-red-400">
            Impossible d&apos;ouvrir ce document.
          </p>
        ) : !src ? (
          <p className="p-4 text-sm text-muted">Chargement du document…</p>
        ) : (
          <iframe
            key={`${source.document_id}-${source.page}-${source.index}`}
            src={src}
            title={`${source.filename}, page ${source.page}`}
            className="h-full w-full"
          />
        )}
      </div>
    </aside>
  );
}
