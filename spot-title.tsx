"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { renameSpot, saveNow, spotName, useSpots } from "@/lib/spots";
import { cn } from "@/lib/utils";

/** The name of the open spot, which can be changed in place, and whether its changes are safe. */
export function SpotTitle({ className }: { className?: string }) {
  const { list, open, saving } = useSpots();
  const spot = list.find((s) => s.id === open);
  const [draft, setDraft] = useState<string | null>(null);
  if (!spot) return null;
  const name = spotName(spot);
  return (
    <div className={className}>
      <label className="group flex items-center gap-2 border-b border-transparent transition-colors focus-within:border-ink hover:border-line-strong">
        <span className="sr-only">Name of this spot</span>
        <input
          value={draft ?? name}
          maxLength={80}
          onFocus={() => setDraft(name)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== null && draft.trim() !== name) renameSpot(draft);
            setDraft(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className="w-full min-w-0 truncate bg-transparent py-0.5 heading-sm outline-none"
        />
        <Icon name="pencil" className="size-4 shrink-0 text-muted" />
      </label>
      <p role="status" className={cn("mt-0.5 tiny", saving === "failed" ? "text-alert" : "text-muted")}>
        {saving === "saving" ? "Saving" : saving === "saved" ? "Saved to your account" : "Not saved: the server did not answer."}
        {saving === "failed" && (
          <button type="button" onClick={() => void saveNow()} className="ml-2 text-link">
            Save again
          </button>
        )}
      </p>
    </div>
  );
}
