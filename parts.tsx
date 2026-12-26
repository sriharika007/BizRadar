import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import type { Flag } from "@/lib/plan/findings";
import { cn } from "@/lib/utils";

export function Section({ title, children, aside, className }: { title: string; children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <section className={cn("border-t border-line pt-6", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="heading-sm">{title}</h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const tones = {
  warn: { icon: "alert", say: "Warning: ", className: "text-alert" },
  unknown: { icon: "info", say: "Not known: ", className: "text-ink" },
  fine: { icon: "check", say: "Fine: ", className: "text-ink" },
} as const;

/** An icon and a sentence. The meaning never rests on colour alone. */
export function Note({ tone, children, className }: { tone: Flag["tone"]; children: ReactNode; className?: string }) {
  const { icon, say, className: colour } = tones[tone];
  return (
    <p className={cn("flex items-start gap-2.5", colour, className)}>
      <Icon name={icon} className="mt-[0.2em] size-[1.1em] shrink-0" weight={2} />
      <span>
        <span className="sr-only">{say}</span>
        {children}
      </span>
    </p>
  );
}

export function TextButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="-my-2 py-2 small text-link">
      {children}
    </button>
  );
}
