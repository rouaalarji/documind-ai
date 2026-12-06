"use client";

import type { DocumentItem, DocumentStatus } from "@/lib/documents";

const STATUS: Record<DocumentStatus, { label: string; className: string }> = {
  pending: { label: "En attente", className: "text-muted" },
  processing: { label: "Indexation en cours…", className: "text-muted" },
  ready: { label: "Prêt", className: "text-accent" },
  failed: { label: "Échec", className: "text-red-600 dark:text-red-400" },
};

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function meta(doc: DocumentItem): string {
  const parts = [formatSize(doc.size_bytes)];
  if (doc.page_count) parts.push(`${doc.page_count} page${doc.page_count > 1 ? "s" : ""}`);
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
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
      {documents.map((doc) => {
        const status = STATUS[doc.status];
        return (
          <li key={doc.id} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{doc.filename}</p>
              <p className="mt-0.5 text-sm text-muted">{meta(doc)}</p>
              {doc.status === "failed" && doc.error && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">{doc.error}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-4 text-sm">
              <span className={`font-medium ${status.className}`}>{status.label}</span>
              <button
                onClick={() => {
                  if (confirm(`Supprimer « ${doc.filename} » ?`)) onDelete(doc);
                }}
                className="rounded-md border border-line px-3 py-1.5 font-medium"
                aria-label={`Supprimer ${doc.filename}`}
              >
                Supprimer
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
