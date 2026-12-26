"use client";

import { useRef } from "react";
import type { Town } from "@/lib/world/town";
import type { World } from "@/lib/world/world";
import { dot, drop, scoutMark, streets, usePainter } from "./frame";

const reachOf = (world: World) => 110 + Math.min(210, world.walker.at.y * 1.6);

/** The streets around Scout, with the way it looks at the top. A tap opens the whole map. */
export function MiniMap({ world, town, onOpen, className }: { world: World; town: Town; onOpen: () => void; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  usePainter(canvas, (pen, w, h) => {
    const { at, yaw, heading } = world.walker;
    const reach = reachOf(world);
    const k = w / 2 / reach;
    const wide = reach * 1.45;
    pen.fillStyle = "#dfe7e2";
    pen.fillRect(0, 0, w, h);
    pen.save();
    pen.translate(w / 2, h / 2);
    pen.rotate(-yaw);
    pen.scale(k, k);
    pen.translate(-at.x, -at.z);
    streets(pen, town, world.way, at.x, at.z, wide, k);
    pen.restore();

    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const put = (x: number, z: number): [number, number] => {
      const [dx, dz] = [(x - at.x) * k, (z - at.z) * k];
      return [w / 2 + dx * cos + dz * sin, h / 2 - dx * sin + dz * cos];
    };
    for (const role of ["demand", "rival"] as const)
      for (const p of world.places) {
        if (p.role !== role) continue;
        const [x, y] = put(p.dx, p.dz);
        if (x > -6 && y > -6 && x < w + 6 && y < h + 6) dot(pen, x, y, 5, role);
      }
    if (world.shop) {
      // Outside the picture it waits at the edge.
      const [x, y] = put(world.shop.x, world.shop.z);
      drop(pen, Math.max(9, Math.min(w - 9, x)), Math.max(9, Math.min(h - 9, y)), 6);
    }
    scoutMark(pen, w / 2, h / 2, 0, heading - yaw);
  });
  return (
    <button type="button" aria-label="Open the map" title="Open the map" onClick={onOpen} className={className}>
      <canvas ref={canvas} aria-hidden className="block size-full" />
    </button>
  );
}
