/** MantisQuiz mark: a minimal praying-mantis glyph, and the wordmark. */
export function Mark({ size = 24, className = "text-violet" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M8.5 3l1.8 3M15.5 3l-1.8 3" />
      <path d="M9 9a3 3 0 0 1 6 0" />
      <circle cx="10.4" cy="8.4" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="13.6" cy="8.4" r="0.7" fill="currentColor" stroke="none" />
      <path d="M12 11v8" />
      <path d="M9.5 11C7 12 5.5 14 5.5 16.5M14.5 11c2.5 1 4 3 4 5.5" />
      <path d="M5.5 16.5l2.6-1.4M18.5 16.5l-2.6-1.4" />
    </svg>
  );
}

export function Wordmark({ height = 20 }: { height?: number }) {
  return (
    <div className="flex items-center gap-2" style={{ height }}>
      <Mark size={height + 6} />
      <span className="font-bold tracking-[-0.3px]" style={{ fontSize: Math.round(height * 0.86) }}>
        <span className="text-fg">Mantis</span>
        <span className="text-violet">Quiz</span>
      </span>
    </div>
  );
}
