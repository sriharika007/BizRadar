"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { metres } from "@/lib/format";
import type { Found } from "@/lib/places";
import type { Town } from "@/lib/world/town";
import type { World } from "@/lib/world/world";
import { colours, dot, drop, scoutMark, streets, usePainter } from "./frame";

interface BigMapProps {
  world: World;
  town: Town;
  found: Found | null;
  onClose: () => void;
  onGo: (x: number, z: number, key: string | null) => void;
  onPlace: (x: number, z: number) => void;
}
interface Picked {
  x: number;
  z: number;
  key: string | null;
  name: string;
}
/** Metres from the middle to the closer edge. */
const CLOSEST = 60;
const WIDEST = 1100;

/** The whole town, north up. Drag to move, pinch or scroll to zoom, tap to choose a spot. */
export function BigMap({ world, town, found, onClose, onGo, onPlace }: BigMapProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const names = useMemo(() => new Map((found?.places ?? []).map((p) => [p.key, p.name])), [found]);
  const looks = useRef({ x: world.walker.at.x, z: world.walker.at.z, reach: 420, dirty: true });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  useEffect(() => {
    looks.current.dirty = true;
  }, [picked]);

  const scale = (w: number, h: number) => Math.min(w, h) / 2 / looks.current.reach;
  usePainter(
    canvas,
    (pen, w, h) => {
      looks.current.dirty = false;
      const k = scale(w, h);
      const wide = Math.hypot(w, h) / 2 / k;
      pen.fillStyle = "#dfe7e2";
      pen.fillRect(0, 0, w, h);
      pen.save();
      pen.translate(w / 2, h / 2);
      pen.scale(k, k);
      pen.translate(-looks.current.x, -looks.current.z);
      streets(pen, town, world.way, looks.current.x, looks.current.z, wide, k);
      pen.restore();
      const put = (x: number, z: number): [number, number] => [w / 2 + (x - looks.current.x) * k, h / 2 + (z - looks.current.z) * k];
      const seen = (x: number, y: number) => x > -10 && y > -10 && x < w + 10 && y < h + 10;

      const taken: [number, number, number, number][] = [];
      const write = (text: string, x: number, y: number, size: number, bold: boolean) => {
        pen.font = `${bold ? 600 : 500} ${size}px ${getComputedStyle(document.body).fontFamily}`;
        const long = pen.measureText(text).width;
        const spot: [number, number, number, number] = [x - long / 2 - 4, y - size / 2 - 3, x + long / 2 + 4, y + size / 2 + 3];
        if (spot[0] < 4 || spot[2] > w - 4 || taken.some((t) => t[0] < spot[2] && t[2] > spot[0] && t[1] < spot[3] && t[3] > spot[1])) return;
        taken.push(spot);
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.lineJoin = "round";
        pen.strokeStyle = "rgb(251 252 250 / 0.92)";
        pen.lineWidth = 4;
        pen.strokeText(text, x, y);
        pen.fillStyle = colours.ink;
        pen.fillText(text, x, y);
      };
      const marked = world.places.filter((p) => p.role !== "other").map((p) => ({ p, at: put(p.dx, p.dz) })).filter(({ at }) => seen(...at));
      for (const role of ["demand", "rival"] as const) for (const { p, at } of marked) if (p.role === role) dot(pen, ...at, k > 0.8 ? 7 : 5, role);
      if (world.shop) drop(pen, ...put(world.shop.x, world.shop.z), 9);
      const { at, yaw, heading } = world.walker;
      scoutMark(pen, ...put(at.x, at.z), yaw, heading);
      if (picked) {
        const [x, y] = put(picked.x, picked.z);
        pen.beginPath();
        pen.arc(x, y, 14, 0, Math.PI * 2);
        pen.strokeStyle = colours.ink;
        pen.lineWidth = 3;
        pen.stroke();
      }
      if (world.shop) {
        const [x, y] = put(world.shop.x, world.shop.z);
        write("Your shop", x, y + 20, 14, true);
      }
      if (k > 0.55) for (const { p, at: [x, y] } of marked) if (p.role === "rival" && p.name) write(p.name, x, y + 17, 13, false);
      const told = new Set<string>();
      for (const { kind, name, line } of town.roadsNear(looks.current.x, looks.current.z, wide)) {
        if (!name || kind > 3 || told.has(name)) continue;
        for (let i = 0; i < line.length; i += 2) {
          const [x, y] = put(line[i]!, line[i + 1]!);
          if (x < 60 || y < 60 || x > w - 60 || y > h - 60) continue;
          write(name, x, y, 13, true);
          told.add(name);
          break;
        }
      }
    },
    () => looks.current.dirty,
  );

  const zoom = (by: number, px?: number, py?: number) => {
    const box = canvas.current!.getBoundingClientRect();
    const [ox, oy] = [(px ?? box.left + box.width / 2) - box.left - box.width / 2, (py ?? box.top + box.height / 2) - box.top - box.height / 2];
    const before = scale(box.width, box.height);
    looks.current.reach = Math.max(CLOSEST, Math.min(WIDEST, looks.current.reach * by));
    const after = scale(box.width, box.height);
    // The spot under the fingers stays there.
    looks.current.x += ox / before - ox / after;
    looks.current.z += oy / before - oy / after;
    looks.current.dirty = true;
  };
  const drag = (e: React.PointerEvent) => {
    const was = pointers.current.get(e.pointerId);
    if (!was) return;
    const box = canvas.current!.getBoundingClientRect();
    const others = [...pointers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    const [dx, dy] = [e.clientX - was.x, e.clientY - was.y];
    moved.current += Math.abs(dx) + Math.abs(dy);
    const share = 1 / (others.length + 1);
    const k = scale(box.width, box.height);
    const limit = town.reach;
    looks.current.x = Math.max(-limit, Math.min(limit, looks.current.x - (dx * share) / k));
    looks.current.z = Math.max(-limit, Math.min(limit, looks.current.z - (dy * share) / k));
    if (others[0]) {
      const o = others[0];
      const [near, far] = [Math.hypot(was.x - o.x, was.y - o.y), Math.hypot(e.clientX - o.x, e.clientY - o.y)];
      if (near > 10 && far > 10) zoom(near / far, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2);
    }
    was.x = e.clientX;
    was.y = e.clientY;
    looks.current.dirty = true;
  };
  const home = () => {
    Object.assign(looks.current, { x: world.walker.at.x, z: world.walker.at.z, reach: 420, dirty: true });
  };
  useEffect(() => {
    // React listens to the wheel passively, which would let the page zoom.
    const el = canvas.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(Math.exp((e.deltaMode ? e.deltaY * 16 : e.deltaY) * 0.0014), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const pick = (e: React.PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    const k = scale(box.width, box.height);
    const [x, z] = [looks.current.x + (e.clientX - box.left - box.width / 2) / k, looks.current.z + (e.clientY - box.top - box.height / 2) / k];
    let best: Picked = { x, z, key: null, name: town.nearestRoad(x, z, 30, (r) => r.name !== null)?.road.name ?? "This spot" };
    let least = 20 / k;
    for (const p of world.places) {
      const away = Math.hypot(p.dx - x, p.dz - z);
      if (p.role === "other" || away > least) continue;
      [least, best] = [away, { x: p.dx, z: p.dz, key: p.key, name: names.get(p.key) ?? (p.name || p.kind) }];
    }
    setPicked(best);
  };

  return (
    <section aria-label="Map of the town" className="pointer-events-auto absolute inset-0 z-20 bg-ground-deep text-ink">
      <canvas
        ref={canvas}
        className="block size-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          if (!pointers.current.size) moved.current = 0;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (!pointers.current.size && moved.current < 10) pick(e);
        }}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      />
      <Button tone="float" size="sm" autoFocus onClick={onClose} className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 lg:top-5 lg:left-5">
        <Icon name="back" />
        Back to 3D
      </Button>
      <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 flex flex-col gap-2 lg:top-5 lg:right-5">
        <MapButton icon="plus" label="Zoom in" onClick={() => zoom(0.62)} />
        <MapButton icon="minus" label="Zoom out" onClick={() => zoom(1.6)} />
        <MapButton icon="locate" label="Show where Scout is" onClick={home} />
      </div>
      <div className="absolute inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-center lg:bottom-5">
        {picked ? (
          <div role="status" className="w-full max-w-md bg-paper p-4 shadow-[0_4px_24px_rgb(7_42_46/0.28)]">
            <p className="truncate heading-sm">{picked.name}</p>
            <p className="small text-muted">{metres(Math.hypot(picked.x - world.walker.at.x, picked.z - world.walker.at.z))} from Scout</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" tone="marigold" className="flex-1" onClick={() => onPlace(picked.x, picked.z)}>
                <Icon name="store" className="size-4.5" />
                Put my shop here
              </Button>
              <Button size="sm" tone="outline" onClick={() => onGo(picked.x, picked.z, picked.key)}>
                Go there
              </Button>
            </div>
          </div>
        ) : (
          <p className="flex flex-wrap items-center justify-center gap-x-4 bg-ink px-4 py-2.5 text-center small text-ground">
            <span>Tap any spot to go there or put your shop there</span>
            <Mark className="rounded-full bg-rival">Competitors</Mark>
            <Mark className="bg-demand">Colleges, hostels, offices</Mark>
          </p>
        )}
      </div>
    </section>
  );
}

function MapButton({ icon, label, onClick }: { icon: "plus" | "minus" | "locate"; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-11 place-items-center rounded-full bg-paper shadow-[0_2px_10px_rgb(7_42_46/0.2)] hover:bg-ground-deep">
      <Icon name={icon} />
    </button>
  );
}
const Mark = ({ className, children }: { className: string; children: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden className={`size-2.5 ring-1 ring-paper ${className}`} />
    {children}
  </span>
);
