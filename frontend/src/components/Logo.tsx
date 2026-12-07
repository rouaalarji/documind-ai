export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="dm-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4F7CFF" />
          <stop offset="1" stopColor="#14B8D4" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dm-logo)" />
      <path d="M9 10h14M9 22h8" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
      <rect x="8" y="14" width="16" height="4.5" rx="2.25" fill="#fff" />
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Logo size={32} />
      <span
        className={`text-[19px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}
      >
        DocuMind
      </span>
    </span>
  );
}
