"use client";

import { useGlides } from "@/lib/hooks";
import { weights, type Factor, type FactorId, type Score } from "@/lib/plan/score";
import { cn } from "@/lib/utils";

const R = 100;
const HOLE = 42;
const GAP = 0.02;
const TAU = Math.PI * 2;

const point = (r: number, a: number) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;

function sector(inner: number, outer: number, from: number, to: number) {
  const large = to - from > Math.PI ? 1 : 0;
  // The gap is the same width at every radius, so the sectors stay parallel at their edges.
  const o = GAP * (R / outer);
  const i = GAP * (R / inner);
  return `M${point(outer, from + o)}A${outer} ${outer} 0 ${large} 1 ${point(outer, to - o)}L${point(inner, to - i)}A${inner} ${inner} 0 ${large} 0 ${point(inner, from + i)}Z`;
}

/** Each factor's place on the dial, as angles. */
const order = Object.keys(weights) as FactorId[];
const total = order.reduce((sum, id) => sum + weights[id], 0);
const spans = Object.fromEntries(
  order.map((id, i) => {
    const before = order.slice(0, i).reduce((sum, other) => sum + weights[other], 0);
    return [id, [(before / total) * TAU, ((before + weights[id]) / total) * TAU]];
  }),
) as Record<FactorId, [number, number]>;

interface DialProps {
  score: Score;
  active?: FactorId | null;
  onActive?: (id: FactorId | null) => void;
  /** Writes each factor's name around the outside. */
  labels?: boolean;
  dark?: boolean;
  className?: string;
}

/**
 * The location score as a picture. Each sector is as wide as its weight, and its
 * filled area is its value, so the filled share of the dial is the score itself.
 * What is not known is hatched, never drawn as zero.
 */
export function Dial({ score, active, onActive, labels, dark, className }: DialProps) {
  const values = useGlides(score.factors.map((f) => f.value ?? 0));
  const said = score.value === null ? `Score withheld. ${score.coverage}% of the evidence is known.` : `Location score ${Math.round(score.value)} out of 100.`;
  const box = labels ? "-150 -132 300 264" : "-104 -104 208 208";
  return (
    <svg viewBox={box} className={cn("overflow-visible select-none", dark ? "text-ground" : "text-ink", className)} role="img" aria-label={said}>
      <defs>
        <pattern id={dark ? "gap-dark" : "gap"} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V7" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.6" />
        </pattern>
      </defs>
      {score.factors.map((factor, i) => {
        const [from, to] = spans[factor.id];
        const outer = Math.sqrt(HOLE ** 2 + (values[i]! / 100) * (R ** 2 - HOLE ** 2));
        const on = active === factor.id;
        return (
          <g
            key={factor.id}
            onPointerEnter={() => onActive?.(factor.id)}
            onPointerLeave={(e) => e.pointerType === "mouse" && onActive?.(null)}
          >
            <path d={sector(HOLE, R, from, to)} fill="currentColor" fillOpacity={0.09} />
            {factor.value === null ? (
              <path d={sector(HOLE, R, from, to)} fill={`url(#${dark ? "gap-dark" : "gap"})`} stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.75" />
            ) : (
              outer > HOLE + 0.4 && (
                <path d={sector(HOLE, outer, from, to)} className="transition-[fill] duration-300" fill={on ? "var(--color-marigold)" : "currentColor"} />
              )
            )}
            {on && <path d={sector(HOLE, R + 2, from, to)} fill="none" stroke="var(--color-marigold-deep)" strokeWidth="2" />}
            {labels && <Label factor={factor} at={(from + to) / 2} />}
          </g>
        );
      })}
      <text textAnchor="middle" fill="currentColor" className="font-[650]">
        {score.value === null ? (
          <>
            <tspan x="0" y="-1" fontSize="15">
              Withheld
            </tspan>
            <tspan x="0" y="15" fontSize="9.5" fontWeight="400">
              {score.coverage}% known
            </tspan>
          </>
        ) : (
          <>
            <tspan x="0" y="9" fontSize="40" letterSpacing="-1.5">
              {Math.round(score.value)}
            </tspan>
            <tspan x="0" y="23" fontSize="9.5" fontWeight="400">
              out of 100
            </tspan>
          </>
        )}
      </text>
    </svg>
  );
}

function Label({ factor, at }: { factor: Factor; at: number }) {
  // Rounded, because Node and the browser differ in the last decimal and React compares the two.
  const x = +((R + 10) * Math.sin(at)).toFixed(2);
  const y = +(-(R + 10) * Math.cos(at)).toFixed(2);
  const anchor = Math.abs(x) < 24 ? "middle" : x > 0 ? "start" : "end";
  return (
    <text x={x} y={y + (y > 60 ? 8 : 0)} textAnchor={anchor} fontSize="11" fill="currentColor" aria-hidden>
      <tspan fontWeight="600">{factor.name}</tspan>
      <tspan x={x} dy="12">
        {factor.value === null ? "not known" : Math.round(factor.value)}
      </tspan>
    </text>
  );
}
