"use client";

import { useRef, useState } from "react";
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

  const open = () => inputRef.current?.click();

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open()}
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
        className={`cursor-pointer rounded-lg border border-dashed px-6 py-10 text-center ${
          dragging ? "border-accent bg-accent/10" : "border-line bg-panel"
        }`}
      >
        <p className="font-medium">Déposez vos PDF ici</p>
        <p className="mt-1 text-sm text-muted">
          ou cliquez pour parcourir · {MAX_MB} Mo maximum par fichier
        </p>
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
        <div className="mt-4" aria-live="polite">
          <div className="flex justify-between text-sm">
            <span className="truncate pr-4">{current.name}</span>
            <span className="text-muted">{current.progress} %</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-accent" style={{ width: `${current.progress}%` }} />
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
