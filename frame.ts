"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Town } from "@/lib/world/town";

/** Paints a canvas about thirty times a second, sharp on every screen. With `changed`, only when that says so. */
export function usePainter(ref: RefObject<HTMLCanvasElement | null>, paint: (pen: CanvasRenderingContext2D, width: number, height: number) => void, changed?: () => boolean) {
  const latest = useRef(paint);
  const check = useRef(changed);
  useEffect(() => {
    latest.current = paint;
    check.current = changed;
  });
  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext("2d");
    if (!canvas || !pen) return;
    let frame = 0;
    let odd = false;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if ((odd = !odd)) return;
      const ratio = Math.min(2, devicePixelRatio);
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      if (!w || !h) return;
      const resized = canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio);
      if (check.current && !check.current() && !resized) return;
      if (resized) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, w, h);
      latest.current(pen, w, h);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ref]);
}

export const colours = { ink: "#0b3b40", inkDeep: "#072a2e", ground: "#edf1ed", paper: "#fbfcfa", marigold: "#f6ae2d", rival: "#c42b6e", demand: "#0077b6" };

/** The short way round, from minus to plus half a turn. */
export const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Round for competitors, square for places that bring customers. */
export function dot(pen: CanvasRenderingContext2D, x: number, y: number, r: number, role: "rival" | "demand") {
  pen.beginPath();
  if (role === "rival") pen.arc(x, y, r, 0, Math.PI * 2);
  else pen.roundRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.5);
  pen.fillStyle = colours[role];
  pen.fill();
  pen.strokeStyle = colours.paper;
  pen.lineWidth = Math.max(1.2, r * 0.3);
  pen.stroke();
}

export function drop(pen: CanvasRenderingContext2D, x: number, y: number, r: number) {
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fillStyle = colours.marigold;
  pen.fill();
  pen.strokeStyle = colours.inkDeep;
  pen.lineWidth = Math.max(1.4, r * 0.34);
  pen.stroke();
}

/** Houses, streets and the way to walk, in metres. The pen has to be moved and scaled by `k` beforehand. */
export function streets(pen: CanvasRenderingContext2D, town: Town, way: Float32Array | null, x: number, z: number, reach: number, k: number) {
  const trace = (line: Float32Array) => {
    pen.moveTo(line[0]!, line[1]!);
    for (let i = 2; i < line.length; i += 2) pen.lineTo(line[i]!, line[i + 1]!);
  };
  pen.beginPath();
  for (const b of town.buildingsNear(x, z, reach)) {
    trace(b.ring);
    pen.closePath();
  }
  pen.fillStyle = "#b9c9c3";
  pen.fill();
  pen.lineCap = pen.lineJoin = "round";
  const roads = town.roadsNear(x, z, reach);
  for (const main of [false, true]) {
    pen.beginPath();
    for (const { kind, line } of roads) if (kind <= 3 === main) trace(line);
    pen.strokeStyle = colours.paper;
    pen.lineWidth = (main ? 5.5 : 2.6) / k;
    pen.stroke();
  }
  if (!way) return;
  pen.beginPath();
  trace(way);
  pen.strokeStyle = "#d98a00";
  pen.lineWidth = 3.5 / k;
  pen.stroke();
}

/** Scout as an arrow, with a fan where the camera looks. */
export function scoutMark(pen: CanvasRenderingContext2D, x: number, y: number, looks: number, heads: number) {
  pen.save();
  pen.translate(x, y);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.arc(0, 0, 34, looks - Math.PI / 2 - 0.5, looks - Math.PI / 2 + 0.5);
  pen.closePath();
  pen.fillStyle = "rgb(11 59 64 / 0.16)";
  pen.fill();
  pen.rotate(heads);
  pen.beginPath();
  pen.moveTo(0, -9);
  pen.lineTo(6.5, 7);
  pen.lineTo(0, 3.5);
  pen.lineTo(-6.5, 7);
  pen.closePath();
  pen.fillStyle = colours.ink;
  pen.fill();
  pen.strokeStyle = colours.paper;
  pen.lineWidth = 1.6;
  pen.stroke();
  pen.restore();
}
