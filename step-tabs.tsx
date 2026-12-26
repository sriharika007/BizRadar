"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { stepOf, steps } from "@/data/steps";
import { cn } from "@/lib/utils";

/** The parts of a check. In the header on wide screens, under the thumb on phones. */
export function StepTabs({ place }: { place: "header" | "bottom" }) {
  const step = stepOf(useSearchParams().get("step"));
  const bottom = place === "bottom";
  return (
    <nav aria-label="Parts of your check" className={bottom ? "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] md:hidden no-print" : "hidden md:block"}>
      <ul className={bottom ? "grid h-(--tabs) grid-cols-4" : "flex gap-1"}>
        {bottom && (
          <li className="contents">
            <Link href="/home/" className="flex flex-col items-center justify-center gap-0.5 tiny leading-none text-muted focus-visible:-outline-offset-3">
              <Icon name="pin" className="size-5.5" />
              Spots
            </Link>
          </li>
        )}
        {steps.map(({ id, name, icon }) => {
          const on = id === step;
          return (
            <li key={id} className="contents">
              <Link
                href={`/check/?step=${id}`}
                scroll={false}
                aria-current={on ? "step" : undefined}
                className={cn(
                  "relative flex items-center justify-center transition-colors duration-300",
                  bottom ? "flex-col gap-0.5 tiny leading-none focus-visible:-outline-offset-3" : "h-11 gap-2 rounded-full px-5 font-medium",
                  bottom ? (on ? "font-semibold text-ink" : "text-muted") : on ? "bg-ink text-ground" : "hover:bg-ink/8",
                )}
              >
                {bottom && on && <span aria-hidden className="absolute inset-x-5 top-0 h-[3px] bg-ink" />}
                <Icon name={icon} className={bottom ? "size-5.5" : "size-4.5"} />
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
