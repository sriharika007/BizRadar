"use client";

import { metres } from "@/lib/format";
import { bearing } from "@/lib/geo";
import { categories, type Place } from "@/lib/places";
import { cn } from "@/lib/utils";

const fills = { rival: "var(--scope-rival, var(--color-rival))", demand: "var(--scope-demand, var(--color-demand))", other: "currentColor" };

interface ScopeProps {
  centre: { lat: number; lon: number };
  radius: number;
  places: Place[];
  /** Sweeps all the time. Off on paper. */
  sweeping?: boolean;
  active?: string | null;
  onActive?: (key: string | null) => void;
  label: string;
  className?: string;
}

/**
 * Real mapped places, drawn by direction and distance from the shop. The beam
 * lights each one as it passes. North is up.
 */
export function Scope({ centre, radius, places, sweeping = true, active, onActive, label, className }: ScopeProps) {
  // The ones that matter most are drawn last, so nothing covers a competitor.
  const layer = { other: 0, demand: 1, rival: 2 };
  const sorted = [...places].sort((a, b) => layer[categories[a.category].role] - layer[categories[b.category].role]);
  return (
    <div className={cn("relative aspect-square", className)}>
      {sweeping && (
        <div aria-hidden className="absolute inset-[4%] overflow-hidden rounded-full">
          <div className="beam size-full animate-sweep rounded-full will-change-transform" />
        </div>
      )}
      <svg viewBox="-104 -104 208 208" className="absolute inset-0 size-full overflow-visible" role="img" aria-label={label}>
        {[1, 0.5].map((share) => (
          <circle key={share} r={96 * share} fill="none" stroke="currentColor" strokeOpacity={share === 1 ? 0.55 : 0.28} strokeWidth="0.6" />
        ))}
        <path d="M0-96V96M-96 0H96" stroke="currentColor" strokeOpacity="0.16" strokeWidth="0.6" />
        <g fill="currentColor" fontSize="6" fillOpacity="0.85">
          <text x="2.5" y="-50.5">
            {metres(radius / 2)}
          </text>
          <text x="2.5" y="-98.5">
            {metres(radius)}, north
          </text>
        </g>
        {sorted.map((place) => {
          const { role } = categories[place.category];
          const angle = bearing(centre, place);
          const r = 96 * Math.min(1, place.distance / radius);
          const x = r * Math.sin((angle * Math.PI) / 180);
          const y = -r * Math.cos((angle * Math.PI) / 180);
          const on = active === place.key;
          const size = role === "other" ? 2.1 : 3.3;
          return (
            <g
              key={place.key}
              transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
              onPointerEnter={() => onActive?.(place.key)}
              onPointerLeave={() => onActive?.(null)}
            >
              <circle r="8" fill="transparent" />
              {sweeping && role !== "other" && (
                <circle r={size} fill={fills[role]} className="echo animate-ping [transform-box:fill-box] [transform-origin:center]" style={{ animationDelay: `${(angle / 360) * 5 - 5}s` }} />
              )}
              {role === "demand" ? (
                <rect x={-size * 0.9} y={-size * 0.9} width={size * 1.8} height={size * 1.8} fill={fills[role]} stroke="var(--scope-ground, var(--color-ground))" strokeWidth="1" />
              ) : (
                <circle r={size} fill={fills[role]} fillOpacity={role === "other" ? 0.5 : 1} stroke="var(--scope-ground, var(--color-ground))" strokeWidth={role === "other" ? 0 : 1} />
              )}
              {on && <circle r={size + 3} fill="none" stroke="currentColor" strokeWidth="1.2" />}
            </g>
          );
        })}
        <circle r="4.6" fill="var(--color-marigold)" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

/** What the shapes on a scope or map mean. */
export function ScopeKey({ rival, className }: { rival: string; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-6 gap-y-2 small", className)}>
      <Key label="Your shop">
        <circle r="4.6" fill="var(--color-marigold)" stroke="currentColor" strokeWidth="1.6" />
      </Key>
      <Key label={rival}>
        <circle r="4.4" fill={fills.rival} />
      </Key>
      <Key label="Brings customers">
        <rect x="-4" y="-4" width="8" height="8" fill={fills.demand} />
      </Key>
      <Key label="Other places">
        <circle r="3" fill="currentColor" fillOpacity="0.5" />
      </Key>
    </ul>
  );
}

function Key({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <svg viewBox="-7 -7 14 14" className="size-4" aria-hidden>
        {children}
      </svg>
      {label}
    </li>
  );
}
