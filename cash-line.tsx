"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { inr, inrShort } from "@/lib/format";
import { useWidth } from "@/lib/hooks";
import { cashLine } from "@/lib/plan/money";

const HEIGHT = 240;
const pad = { top: 18, right: 14, bottom: 28, left: 62 };
const NORMAL = "var(--color-ink)";
const BAD = "var(--color-alert)";

function ticks(low: number, high: number) {
  const rough = (high - low) / 4;
  const size = 10 ** Math.floor(Math.log10(Math.max(1, rough)));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= rough) ?? size * 10;
  const list: number[] = [];
  for (let at = Math.ceil(low / step) * step; at <= high + 1; at += step) list.push(Math.abs(at) < 1 ? 0 : at);
  return list;
}

/** What the shop has paid back after each month, in a year of normal months and a year of bad ones. */
export function CashLine({ investment, normal, bad }: { investment: number; normal: number; bad: number }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [at, setAt] = useState<number | null>(null);

  const lines = [
    { label: "Normal months", stroke: NORMAL, points: cashLine(investment, normal) },
    { label: "Bad months", stroke: BAD, points: cashLine(investment, bad) },
  ];
  const all = lines.flatMap((l) => l.points);
  const low = Math.min(0, ...all);
  const high = Math.max(0, ...all);
  const room = (high - low || 1) * 0.06;
  const x = (month: number) => pad.left + (month / 12) * (width - pad.left - pad.right);
  const y = (value: number) => pad.top + ((high + room - value) / (high - low + room * 2 || 1)) * (HEIGHT - pad.top - pad.bottom);
  const path = (points: number[]) => points.map((v, m) => `${m ? "L" : "M"}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join("");

  const follow = (e: PointerEvent<SVGSVGElement>) => {
    const left = e.currentTarget.getBoundingClientRect().left;
    const month = Math.round(((e.clientX - left - pad.left) / (width - pad.left - pad.right)) * 12);
    setAt(Math.max(0, Math.min(12, month)));
  };
  const steer = (e: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setAt((now) => Math.max(0, Math.min(12, (now ?? 0) + move)));
  };
  const month = at ?? 12;

  return (
    <figure ref={box}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pb-3">
        <span className="font-medium">Set-up money earned back over a year</span>
        <span className="small text-muted" aria-live="polite">
          {month === 0 ? "On opening day" : `After month ${month}`}
        </span>
      </figcaption>
      <ul className="flex flex-wrap gap-x-7 gap-y-1 small">
        {lines.map((line) => (
          <li key={line.label} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-5" style={{ background: line.stroke }} />
            {line.label}
            <strong className="font-semibold tabular-nums">{inr(line.points[month]!)}</strong>
          </li>
        ))}
      </ul>
      <div className="mt-2" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            tabIndex={0}
            role="img"
            aria-label={`Money position by month. After 12 months: ${lines.map((l) => `${l.label.toLowerCase()} ${inr(l.points[12]!)}`).join(", ")}. Use the left and right arrow keys to read each month.`}
            onPointerMove={follow}
            onPointerDown={follow}
            onPointerLeave={() => setAt(null)}
            onKeyDown={steer}
            onBlur={() => setAt(null)}
            className="touch-pan-y overflow-visible"
          >
            {ticks(low, high).map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-ink)" strokeOpacity={t === 0 ? 0.6 : 0.13} />
                <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fontSize="13" fill="var(--color-muted)">
                  {inrShort(t)}
                </text>
              </g>
            ))}
            {(width < 460 ? [0, 6, 12] : [0, 3, 6, 9, 12]).map((m) => (
              <text key={m} x={x(m)} y={HEIGHT - 6} textAnchor={m === 0 ? "start" : m === 12 ? "end" : "middle"} fontSize="13" fill="var(--color-muted)">
                {m === 0 ? "Opening" : `Month ${m}`}
              </text>
            ))}
            {at !== null && <line x1={x(at)} x2={x(at)} y1={pad.top} y2={HEIGHT - pad.bottom} stroke="var(--color-ink)" strokeOpacity="0.4" />}
            {lines.map((line) => (
              <path key={line.label} d={path(line.points)} fill="none" stroke={line.stroke} strokeWidth="2" strokeLinejoin="round" />
            ))}
            {lines.map((line) => (
              <circle key={line.label} cx={x(month)} cy={y(line.points[month]!)} r="4.5" fill={line.stroke} stroke="var(--color-paper)" strokeWidth="2" />
            ))}
          </svg>
        )}
      </div>
    </figure>
  );
}
