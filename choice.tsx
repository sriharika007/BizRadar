"use client";

import * as m from "framer-motion/m";
import { useId, type ReactNode } from "react";
import type { IconName } from "@/data/icons";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

interface Option<T> {
  value: T;
  label: string;
  icon?: IconName;
}

interface ChoiceProps<T extends string | number> {
  label: string;
  /** Hide the label when a heading right above already says it. */
  hideLabel?: boolean;
  options: readonly Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** `pills` wrap onto more lines. `bar` is one joined row of equal parts. */
  look?: "pills" | "bar";
  aside?: ReactNode;
}

/** One answer from a few. Real radio buttons underneath, so arrow keys and screen readers just work. */
export function Choice<T extends string | number>({ label, hideLabel, options, value, onChange, look = "pills", aside }: ChoiceProps<T>) {
  const name = useId();
  const bar = look === "bar";
  return (
    <fieldset className="min-w-0">
      <legend className={cn("pb-2.5 font-medium", hideLabel && "sr-only")}>{label}</legend>
      <div className={cn(bar ? "grid auto-cols-fr grid-flow-col rounded-full bg-ink/7 p-1" : "flex flex-wrap gap-2")}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "relative flex cursor-pointer items-center justify-center gap-2 rounded-full transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink",
                bar ? "h-11 px-2 text-center leading-tight whitespace-nowrap max-[22rem]:px-1" : "h-11 border px-4",
                on ? "border-transparent text-ground" : cn("hover:border-ink", bar ? "text-ink" : "border-line-strong/50 bg-paper"),
              )}
            >
              <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onChange(option.value)} />
              {on && (
                <m.span
                  layoutId={`${name}-pill`}
                  className="absolute -inset-px rounded-full bg-ink"
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              {option.icon && (
                <span className="relative">
                  <Icon name={option.icon} className="size-[1.125rem]" />
                </span>
              )}
              <span className="relative">{option.label}</span>
            </label>
          );
        })}
      </div>
      {aside}
    </fieldset>
  );
}
