/** Scout, flat. Used where the 3D one would be too small or is not wanted. */
export function ScoutFace({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 7V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="3.4" r="2" fill="var(--color-marigold)" />
      <rect x="4" y="7" width="24" height="19" rx="8.5" fill="currentColor" />
      <rect x="7.5" y="11" width="17" height="10.5" rx="5.2" fill="var(--color-ground)" />
      <circle cx="12.6" cy="16.2" r="1.9" fill="var(--color-ink)" />
      <circle cx="19.4" cy="16.2" r="1.9" fill="var(--color-ink)" />
      <path d="M2.4 14v5M29.6 14v5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
