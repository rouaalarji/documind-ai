import type { ReactNode } from "react";
import { solid } from "@/lib/docs";

interface Props {
  text: string;
  /** Teinte (1 à 8) de chaque source existante : seuls ces [n] deviennent cliquables. */
  colors?: Record<number, number>;
  onCite?: (index: number) => void;
}

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[\d+\]|\*[^*\s][^*\n]*\*)/;
const HEADING = /^(#{1,4})\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

const isRow = (line: string) => line.trim().startsWith("|");
const isSeparator = (line: string) => /^\s*\|[\s:|-]+\|?\s*$/.test(line) && line.includes("-");
const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

function startsBlock(lines: string[], i: number): boolean {
  const line = lines[i];
  return (
    line.trim().startsWith("```") ||
    HEADING.test(line) ||
    RULE.test(line) ||
    LIST.test(line) ||
    (isRow(line) && isSeparator(lines[i + 1] ?? ""))
  );
}

function renderInline(text: string, props: Props, keyBase: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (!part) return null;
    const key = `${keyBase}-${i}`;

    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={key} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={key} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    const cite = /^\[(\d+)\]$/.exec(part);
    if (cite) {
      const n = Number(cite[1]);
      const color = props.colors?.[n];
      if (props.onCite && color !== undefined) {
        return (
          <button
            key={key}
            type="button"
            onClick={() => props.onCite?.(n)}
            className="mx-0.5 rounded-md px-1.5 py-0.5 align-[0.1em] font-mono text-[11px] font-bold text-white transition hover:brightness-110"
            style={{ backgroundColor: solid(color) }}
            aria-label={`Ouvrir la source ${n}`}
          >
            [{n}]
          </button>
        );
      }
      return <span key={key}>{part}</span>;
    }
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export default function Markdown(props: Props) {
  const lines = props.text.replace(/\r\n/g, "\n").split("\n");
  const out: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const key = `b${i}`;

    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      i++;
      out.push(
        <pre
          key={key}
          className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-xs leading-6 text-slate-100"
        >
          <code>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      out.push(
        <h4 key={key} className="mt-5 text-[15px] font-bold first:mt-0">
          {renderInline(heading[2], props, key)}
        </h4>,
      );
      i++;
      continue;
    }

    if (RULE.test(line)) {
      out.push(<hr key={key} className="my-5 border-line" />);
      i++;
      continue;
    }

    if (isRow(line) && isSeparator(lines[i + 1] ?? "")) {
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isRow(lines[i])) rows.push(splitRow(lines[i++]));
      out.push(
        <div key={key} className="mt-3 overflow-x-auto rounded-xl border border-slate-200 first:mt-0">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {header.map((cell, j) => (
                  <th key={j} className="bg-slate-50 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {renderInline(cell, props, `${key}h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, j) => (
                    <td key={j} className="border-t border-slate-100 px-3 py-2 align-top">
                      {renderInline(cell, props, `${key}r${r}c${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const first = LIST.exec(line);
    if (first) {
      const ordered = /^\d/.test(first[2]);
      const items: { indent: number; text: string }[] = [];
      for (let m = LIST.exec(lines[i]); i < lines.length && m; m = LIST.exec(lines[i] ?? "")) {
        items.push({ indent: m[1].length, text: m[3] });
        i++;
      }
      const Tag = ordered ? "ol" : "ul";
      out.push(
        <Tag
          key={key}
          className={`mt-3 space-y-1.5 pl-5 marker:text-muted first:mt-0 ${
            ordered ? "list-decimal" : "list-disc"
          }`}
        >
          {items.map((item, j) => (
            <li key={j} className={item.indent >= 2 ? "ml-5" : undefined}>
              {renderInline(item.text, props, `${key}-${j}`)}
            </li>
          ))}
        </Tag>,
      );
      continue;
    }

    const paragraph = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i)) {
      paragraph.push(lines[i].trim());
      i++;
    }
    out.push(
      <p key={key} className="mt-3 first:mt-0">
        {renderInline(paragraph.join(" "), props, key)}
      </p>,
    );
  }

  return <div className="text-[15px] leading-[1.75] text-slate-800">{out}</div>;
}
