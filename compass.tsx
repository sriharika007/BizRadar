"use client";

import { useRef } from "react";
import type { World } from "@/lib/world/world";
import { colours, dot, drop, turnTo, usePainter } from "./frame";

const SPAN = 2.5;
const letters = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** Which way things are: the closest competitors, the places that bring customers, and the way home. */
export function Compass({ world, className }: { world: World; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  usePainter(canvas, (pen, w, h) => {
    const { walker, places, shop } = world;
    const { at, yaw } = walker;
    const at_ = (angle: number) => w / 2 + (turnTo(yaw, angle) / SPAN) * w;
    const font = getComputedStyle(canvas.current!).fontFamily;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillStyle = colours.ground;
    pen.strokeStyle = "rgb(237 241 237 / 0.5)";
    pen.lineWidth = 1.2;
    const low = h - 13;
    for (let i = 0; i < 48; i++) {
      const x = at_((i / 48) * Math.PI * 2);
      if (x < 6 || x > w - 6) continue;
      const fade = Math.min(1, Math.min(x, w - x) / 46);
      pen.globalAlpha = fade;
      if (i % 6 === 0) {
        pen.font = `${i % 12 ? 500 : 700} ${i % 12 ? 13 : 16}px ${font}`;
        pen.fillText(letters[i / 6]!, x, low + 1);
      } else {
        pen.beginPath();
        pen.moveTo(x, low - 3);
        pen.lineTo(x, low + 3);
        pen.stroke();
      }
    }
    const near = places
      .filter((p) => p.role !== "other")
      .map((p) => ({ p, d: Math.hypot(p.dx - at.x, p.dz - at.z) }))
      .filter(({ d }) => d < 900)
      .sort((a, b) => a.d - b.d);
    const shown = [...near.filter(({ p }) => p.role === "rival").slice(0, 5), ...near.filter(({ p }) => p.role === "demand").slice(0, 4)];
    const high = 13;
    for (const { p, d } of shown.reverse()) {
      const x = at_(Math.atan2(p.dx - at.x, at.z - p.dz));
      if (x < 10 || x > w - 10) continue;
      pen.globalAlpha = Math.min(1, Math.min(x, w - x) / 40);
      dot(pen, x, high, 8.5 - Math.min(4, d / 180), p.role as "rival" | "demand");
    }
    if (shop) {
      const x = Math.max(12, Math.min(w - 12, at_(Math.atan2(shop.x - at.x, at.z - shop.z))));
      pen.globalAlpha = 1;
      drop(pen, x, high, 7.5);
    }
    pen.globalAlpha = 1;
    pen.beginPath();
    pen.moveTo(w / 2, h - 1);
    pen.lineTo(w / 2 - 5, h + 6);
    pen.lineTo(w / 2 + 5, h + 6);
    pen.fillStyle = colours.marigold;
    pen.fillRect(w / 2 - 1, 2, 2, h - 4);
  });
  return <canvas ref={canvas} aria-hidden className={className} />;
}
