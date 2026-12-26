import { cn } from "@/lib/utils";

/** The mark is the location dial in small: one sector swept, one place found. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-[1.3333em]", className)} aria-hidden>
      <path d="M16 16V3.5A12.5 12.5 0 0 1 28.5 16Z" fill="var(--color-marigold)" />
      <path d="M16 3.5A12.5 12.5 0 1 0 28.5 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 9.2A6.8 6.8 0 1 0 22.8 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.6" fill="currentColor" />
    </svg>
  );
}

/** Everything in it follows the font size: 1.5rem unless `size` says otherwise. */
export function Logo({ size = "text-[1.5rem]" }: { size?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.42em]", size)}>
      <LogoMark />
      <span className="translate-y-[0.06em] leading-none font-[660] tracking-[-0.03em] [font-stretch:94%]">BizRadar</span>
    </span>
  );
}
