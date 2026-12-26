"use client";

import { inr } from "@/lib/format";
import { useGlide } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/**
 * A profit figure that is physically squeezed. It is at its widest when the
 * month goes as planned and narrows as the bad month eats into it.
 */
export function Squeeze({ profit, normal, className }: { profit: number; normal: number; className?: string }) {
  const shown = useGlide(profit);
  const left = normal > 0 ? Math.max(0, Math.min(1, shown / normal)) : 0;
  return (
    <output
      aria-live="off"
      className={cn("block leading-[0.86] font-[660] tracking-[-0.03em] whitespace-nowrap", className)}
      style={{ fontStretch: `${(75 + left * 45).toFixed(1)}%` }}
    >
      {inr(Math.round(shown / 10) * 10 === 0 && profit === 0 ? 0 : shown)}
    </output>
  );
}
