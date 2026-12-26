import { icons, type IconName } from "@/data/icons";

/** Decorative by default: put the meaning in the text beside it. */
export function Icon({ name, className = "size-5", weight = 1.75 }: { name: IconName; className?: string; weight?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={icons[name]} />
    </svg>
  );
}
