"use client";

import Link from "next/link";
import { useState } from "react";
import { IconChat, IconTrash } from "@/components/Icons";
import { docCode, docColor, solid } from "@/lib/docs";
import type { DocumentItem, DocumentStatus } from "@/lib/documents";

function StatusPill({ status }: { status: DocumentStatus }) {
  const base = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1";
  if (status === "ready") {
    return (
      <span className={`${base} bg-emerald-50 text-emerald-700 ring-emerald-200`}>
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Prêt
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className={`${base} bg-red-50 text-red-700 ring-red-200`}>
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        Échec
      </span>
    );
  }
  return (
    <span className={`${base} bg-amber-50 text-amber-800 ring-amber-200`}>
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
      {status === "pending" ? "En attente" : "Indexation"}
    </span>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function meta(doc: DocumentItem): string {
  const parts = [formatSize(doc.size_bytes)];
  if (doc.page_count) parts.push(`${doc.page_count} pages`);
  parts.push(new Date(doc.created_at).toLocaleDateString("fr-FR"));
  return parts.join(" · ");
}

export default function DocumentList({
  documents,
  onDelete,
}: {
  documents: DocumentItem[];
  onDelete: (doc: DocumentItem) => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {documents.map((doc) => (
        <li key={doc.id} className="card flex flex-col p-5 transition hover:shadow-lift">
          <div className="flex items-start gap-4">
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-mono text-sm font-bold text-white"
              style={{ backgroundColor: solid(docColor(doc.id)) }}
            >
              {docCode(doc.filename)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-extrabold" title={doc.filename}>
                {doc.filename}
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-500">{meta(doc)}</p>
              <div className="mt-2">
                <StatusPill status={doc.status} />
              </div>
            </div>
          </div>

          {doc.status === "failed" && doc.error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {doc.error}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
            {confirmId === doc.id ? (
              <>
                <span className="text-sm font-semibold text-red-600">Supprimer ce document ?</span>
                <span className="flex gap-2">
                  <button
                    onClick={() => {
                      setConfirmId(null);
                      onDelete(doc);
                    }}
                    className="btn btn-sm bg-red-600 text-white hover:bg-red-700"
                  >
                    Supprimer
                  </button>
                  <button onClick={() => setConfirmId(null)} className="btn-secondary btn-sm">
                    Annuler
                  </button>
                </span>
              </>
            ) : (
              <>
                {doc.status === "ready" ? (
                  <Link href={`/chat?doc=${doc.id}`} className="btn-primary btn-sm">
                    <IconChat size={15} />
                    Interroger
                  </Link>
                ) : (
                  <span className="text-xs font-medium text-slate-400">
                    {doc.status === "failed" ? "Non utilisable" : "Disponible bientôt"}
                  </span>
                )}
                <button
                  onClick={() => setConfirmId(doc.id)}
                  aria-label={`Supprimer ${doc.filename}`}
                  title="Supprimer"
                  className="btn-danger btn-sm !px-2.5"
                >
                  <IconTrash size={15} />
                </button>
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
