"use client";

import { useCallback, useEffect, useState } from "react";
import DocumentList from "@/components/DocumentList";
import UploadZone from "@/components/UploadZone";
import { deleteDocument, listDocuments, type DocumentItem } from "@/lib/documents";

export default function DashboardPage() {
  const [docs, setDocs] = useState<DocumentItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDocs(await listDocuments());
      setError(null);
    } catch {
      setError("Impossible de charger vos documents.");
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Tant qu'un document est en cours d'indexation, on interroge l'API toutes les 2,5 s.
  const polling = docs?.some((d) => d.status === "pending" || d.status === "processing") ?? false;
  useEffect(() => {
    if (!polling) return;
    const id = setInterval(refresh, 2500);
    return () => clearInterval(id);
  }, [polling, refresh]);

  async function handleDelete(doc: DocumentItem) {
    try {
      await deleteDocument(doc.id);
      setDocs((prev) => prev?.filter((d) => d.id !== doc.id) ?? null);
    } catch {
      setError("La suppression a échoué. Réessayez.");
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Vos documents</h1>

      <div className="mt-6">
        <UploadZone onUploaded={(doc) => setDocs((prev) => [doc, ...(prev ?? [])])} />
      </div>

      {error && (
        <p role="alert" className="mt-6 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="mt-8">
        {docs === null ? (
          !error && <p className="text-sm text-muted">Chargement…</p>
        ) : docs.length === 0 ? (
          <div className="rounded-lg border border-line p-10 text-center">
            <p className="font-medium">Aucun document pour le moment</p>
            <p className="mt-1 text-sm text-muted">
              Importez un PDF : il sera découpé et indexé pour vos questions.
            </p>
          </div>
        ) : (
          <DocumentList documents={docs} onDelete={handleDelete} />
        )}
      </div>
    </main>
  );
}
