"use client";

import { useRef, useState } from "react";
import { IconUpload } from "@/components/Icons";
import { uploadDocument, type DocumentItem } from "@/lib/documents";

const MAX_MB = 20;

export default function UploadZone({ onUploaded }: { onUploaded: (doc: DocumentItem) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [current, setCurrent] = useState<{ name: string; progress: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | File[]) {
    setError(null);
    for (const file of Array.from(files)) {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        setError(`« ${file.name} » n'est pas un PDF.`);
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        setError(`« ${file.name} » dépasse ${MAX_MB} Mo.`);
        continue;
      }
      setCurrent({ name: file.name, progress: 0 });
      try {
        const doc = await uploadDocument(file, (progress) =>
          setCurrent({ name: file.name, progress }),
        );
        onUploaded(doc);
      } catch (err) {
        setError(err instanceof Error ? err.message : "L'envoi a échoué.");
      }
    }
    setCurrent(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragging
            ? "border-accent bg-accent/10 shadow-lift"
            : "border-slate-300 bg-white/70 hover:border-accent/60 hover:bg-white"
        }`}
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-[#4F7CFF] to-[#14B8D4] text-white shadow-glow">
          <IconUpload size={26} />
        </span>
        <p className="mt-4 text-lg font-extrabold">Glissez vos PDF ici</p>
        <p className="mt-1 text-sm text-slate-500">
          ou choisissez-les depuis votre ordinateur · {MAX_MB} Mo maximum par fichier
        </p>
        <button type="button" onClick={() => inputRef.current?.click()} className="btn-primary mt-5">
          Parcourir les fichiers
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {current && (
        <div className="card mt-4 px-5 py-4" aria-live="polite">
          <div className="flex justify-between text-sm font-semibold">
            <span className="truncate pr-4">{current.name}</span>
            <span className="font-mono text-slate-500">{current.progress} %</span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#3F6FFF] to-[#14B8D4] transition-[width]"
              style={{ width: `${current.progress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}
