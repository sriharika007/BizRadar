"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { num } from "@/lib/format";
import type { Known } from "@/lib/plan/types";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-none border border-line-strong bg-paper text-ink transition-colors placeholder:text-muted/80 hover:border-ink focus:border-ink focus:outline-2 focus:-outline-offset-1 focus:outline-ink aria-invalid:border-alert aria-invalid:focus:outline-alert";

interface NumberFieldProps {
  label: string;
  value: Known;
  onChange: (value: Known) => void;
  prefix?: string;
  suffix?: string;
  /** Beside the label, such as "Sample" for a figure that is not the person's own. */
  tag?: ReactNode;
  hint?: ReactNode;
  placeholder?: string;
  min?: number;
  max?: number;
  className?: string;
}

/** A plain figure while typing, grouped the Indian way when left. Empty means "not known". */
export function NumberField({ label, value, onChange, prefix, suffix, tag, hint, placeholder, min = 0, max, className }: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const wrong = value !== null && (value < min || (max !== undefined && value > max));
  const note = wrong ? (max === undefined ? `Enter ${num(min)} or more` : `Enter a number from ${num(min)} to ${num(max)}`) : hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3 pb-1.5 font-medium">
        {label}
        {tag && <span className="tiny font-normal text-muted">{tag}</span>}
      </label>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-muted">{prefix}</span>}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={draft ?? (value === null ? "" : num(value))}
          placeholder={placeholder}
          aria-invalid={wrong || undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          onFocus={(e) => {
            setDraft(value === null ? "" : String(value));
            const box = e.currentTarget;
            requestAnimationFrame(() => box.select());
          }}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const typed = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
            setDraft(typed);
            onChange(typed === "" || typed === "." ? null : Number(typed));
          }}
          className={cn(control, "h-12 tabular-nums", prefix ? "pl-8" : "pl-3.5", suffix ? "pr-14" : "pr-3.5")}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-muted">{suffix}</span>}
      </div>
      {note && (
        <p id={`${id}-note`} className={cn("pt-1.5 tiny", wrong ? "text-alert" : "text-muted")}>
          {note}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, hint, className, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block pb-1.5 font-medium">
        {label}
      </label>
      <input id={id} type="text" autoComplete="off" className={cn(control, "h-12 px-3.5")} aria-describedby={hint ? `${id}-note` : undefined} {...props} />
      {hint && (
        <p id={`${id}-note`} className="pt-1.5 tiny text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({ label, className, ...props }: ComponentProps<"textarea"> & { label: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block pb-1.5 font-medium">
        {label}
      </label>
      <textarea id={id} className={cn(control, "min-h-28 px-3.5 py-3")} {...props} />
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max: number;
  step?: number;
  /** How the value reads, such as "30% fewer". */
  say: (value: number) => string;
}

export function Slider({ label, value, onChange, max, step = 1, say }: SliderProps) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id} className="heading-sm tabular-nums">
          {say(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        aria-valuetext={say(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider"
        style={{ "--fill": `${(value / max) * 100}%` } as React.CSSProperties}
      />
    </div>
  );
}
