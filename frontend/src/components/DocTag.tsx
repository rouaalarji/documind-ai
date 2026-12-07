import { docCode, docColor, solid, tint } from "@/lib/docs";

export function DocSquare({ id }: { id: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: solid(docColor(id)) }}
    />
  );
}

/** Identité d'un document : badge plein (code) ou pastille avec le nom complet. */
export function DocTag({
  id,
  filename,
  full = false,
  className = "",
}: {
  id: string;
  filename: string;
  full?: boolean;
  className?: string;
}) {
  const color = docColor(id);
  if (!full) {
    return (
      <span
        title={filename}
        className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-1 font-mono text-[10px] font-bold leading-none text-white ${className}`}
        style={{ backgroundColor: solid(color) }}
      >
        {docCode(filename)}
      </span>
    );
  }
  return (
    <span
      title={filename}
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full py-1 pl-2.5 pr-3 text-xs font-semibold ${className}`}
      style={{ backgroundColor: tint(color, 0.12), color: solid(color) }}
    >
      <DocSquare id={id} />
      <span className="truncate">{filename}</span>
    </span>
  );
}
