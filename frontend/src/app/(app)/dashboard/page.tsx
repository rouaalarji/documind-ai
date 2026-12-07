"use client";

import { useCallback, useEffect, useState } from "react";
import DocumentList from "@/components/DocumentList";
import { IconFiles, IconLayers, IconList, IconCheck } from "@/components/Icons";
import UploadZone from "@/components/UploadZone";
import { useChat } from "@/context/ChatProvider";
import { deleteDocument, listDocuments, type DocumentItem } from "@/lib/documents";

function Stat({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone}`}>{icon}</span>
      <div>
        <p className="text-2xl font-extrabold leading-none tracking-tight">{value}</p>
        <p className="mt-1 text-xs font-semibold text-slate-500">{label}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { refreshDocuments } = useChat();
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
    if (!polling) {
      refreshDocuments();
      return;
    }
    const id = setInterval(refresh, 2500);
    return () => clearInterval(id);
  }, [polling, refresh, refreshDocuments]);

  async function handleDelete(doc: DocumentItem) {
    try {
      await deleteDocument(doc.id);
      setDocs((prev) => prev?.filter((d) => d.id !== doc.id) ?? null);
      refreshDocuments();
    } catch {
      setError("La suppression a échoué. Réessayez.");
    }
  }

  const ready = docs?.filter((d) => d.status === "ready") ?? [];
  const pages = ready.reduce((sum, d) => sum + (d.page_count ?? 0), 0);
  const chunks = ready.reduce((sum, d) => sum + (d.chunk_count ?? 0), 0);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-[34px] font-extrabold tracking-tight">Mes documents</h1>
      <p className="mt-1.5 text-[15px] text-slate-500">
        Importez vos PDF, puis interrogez-les : chaque réponse cite sa page.
      </p>

      {docs !== null && docs.length > 0 && (
        <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Documents" value={docs.length} icon={<IconFiles size={22} />} tone="bg-blue-100 text-blue-700" />
          <Stat label="Prêts" value={ready.length} icon={<IconCheck size={22} />} tone="bg-emerald-100 text-emerald-700" />
          <Stat label="Pages indexées" value={pages} icon={<IconLayers size={22} />} tone="bg-violet-100 text-violet-700" />
          <Stat label="Extraits" value={chunks} icon={<IconList size={22} />} tone="bg-amber-100 text-amber-700" />
        </div>
      )}

      <div className="mt-7">
        <UploadZone
          onUploaded={(doc) => {
            setDocs((prev) => [doc, ...(prev ?? [])]);
            refreshDocuments();
          }}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-9">
        {docs === null ? (
          !error && <p className="text-sm text-slate-500">Chargement…</p>
        ) : docs.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="text-lg font-extrabold">Aucun document pour le moment</p>
            <p className="mt-1 text-sm text-slate-500">
              Importez un PDF : il sera découpé et indexé, puis prêt à être interrogé.
            </p>
          </div>
        ) : (
          <>
            <h2 className="mb-4 text-lg font-extrabold">Bibliothèque</h2>
            <DocumentList documents={docs} onDelete={handleDelete} />
          </>
        )}
      </div>
    </main>
  );
}
