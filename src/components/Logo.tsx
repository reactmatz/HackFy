/** HackFy mark (a chalk-drawn terminal prompt) and the two-tone wordmark. */
export function Mark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="4" width="19" height="16" rx="3" stroke="var(--color-chalk)" strokeWidth="1.6" opacity="0.8" />
      <path d="M6.5 9.5l3 2.5-3 2.5" stroke="var(--color-violet-soft)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 15h5" stroke="var(--color-chalk)" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function Wordmark({ height = 20 }: { height?: number }) {
  return (
    <div className="flex items-center gap-2" style={{ height }}>
      <Mark size={height + 6} />
      <span className="font-bold tracking-[-0.3px]" style={{ fontSize: Math.round(height * 0.92) }}>
        <span className="text-chalk">Hack</span>
        <span className="text-violet-soft">Fy</span>
        <span className="text-violet-soft">.</span>
      </span>
    </div>
  );
}
