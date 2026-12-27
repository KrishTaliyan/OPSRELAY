/** A countdown ring for illustrations. The real one is SlaRing. */
export const StillRing = ({ share, label, detail, className }) => (
  <div className={`relative shrink-0 ${className}`}>
    <svg viewBox="0 0 100 100" className="size-full -rotate-90">
      <circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" strokeWidth="8" opacity="0.18" />
      <circle
        cx="50"
        cy="50"
        r="43"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray={`${share} 100`}
        className="ring-value"
      />
    </svg>
    <p className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
      <span className="font-display text-sm font-semibold text-ink sm:text-base">{label}</span>
      <span className="text-xs text-muted">{detail}</span>
    </p>
  </div>
);
