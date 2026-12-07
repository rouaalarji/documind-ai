/** Repères d'angle façon plan technique ; le parent doit être `relative`. */
export default function Ticks() {
  const base = "pointer-events-none absolute h-2.5 w-2.5 border-ink/70";
  return (
    <>
      <span aria-hidden="true" className={`${base} -left-px -top-px border-l border-t`} />
      <span aria-hidden="true" className={`${base} -right-px -top-px border-r border-t`} />
      <span aria-hidden="true" className={`${base} -bottom-px -left-px border-b border-l`} />
      <span aria-hidden="true" className={`${base} -bottom-px -right-px border-b border-r`} />
    </>
  );
}
