"use client";

import { useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import type { World } from "@/lib/world/world";

const REACH = 44;

/** For a thumb. Pushed all the way, Scout runs. */
export function ThumbStick({ world, className }: { world: World; className?: string }) {
  const knob = useRef<HTMLSpanElement>(null);
  const from = useRef<{ id: number; x: number; y: number } | null>(null);
  const move = (x: number, y: number) => {
    const long = Math.hypot(x, y);
    const k = long > REACH ? REACH / long : 1;
    world.controls.push((x * k) / REACH, (-y * k) / REACH);
    if (knob.current) knob.current.style.transform = `translate3d(${x * k}px, ${y * k}px, 0)`;
  };
  const end = (e: React.PointerEvent) => {
    if (from.current?.id !== e.pointerId) return;
    from.current = null;
    move(0, 0);
  };
  return (
    <div
      aria-hidden
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { id: e.pointerId, x: box.left + box.width / 2, y: box.top + box.height / 2 };
        move(e.clientX - from.current.x, e.clientY - from.current.y);
      }}
      onPointerMove={(e) => from.current?.id === e.pointerId && move(e.clientX - from.current.x, e.clientY - from.current.y)}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
      className={cn("grid size-30 touch-none place-items-center rounded-full border-2 border-paper/70 bg-ink-deep/35 select-none", className)}
    >
      <span ref={knob} className="grid size-14 place-items-center rounded-full bg-paper text-ink shadow-[0_2px_10px_rgb(7_42_46/0.35)]">
        <Icon name="walk" className="size-6" />
      </span>
    </div>
  );
}

/** Climbs or sinks for as long as it is held. */
export function LiftButton({ world, way }: { world: World; way: 1 | -1 }) {
  const end = () => world.controls.lift(0);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        world.controls.lift(way);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
      className="grid size-13 touch-none place-items-center rounded-full bg-paper text-ink shadow-[0_2px_10px_rgb(7_42_46/0.25)] select-none active:bg-marigold"
    >
      <Icon name={way > 0 ? "up" : "down"} />
      <span className="sr-only">{way > 0 ? "Higher" : "Lower"}</span>
    </button>
  );
}
