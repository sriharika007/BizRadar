import { icons } from "@/data/icons";
import { categories, categoryIds, type Category, type Role } from "../places";

export const roleColours: Record<Role, string> = { rival: "#c42b6e", demand: "#0077b6", other: "#5f7a79" };
/** One square of the sheet that all pin heads are painted on. */
export const CELL = 128;

/** Rivals are round and places that bring customers are square, so colour is never the only sign. */
function drawHead(ctx: CanvasRenderingContext2D, category: Category) {
  const { role, icon } = categories[category];
  const middle = CELL / 2;
  const half = 50;
  const shape = new Path2D();
  if (role === "demand") shape.roundRect(middle - half, middle - half, half * 2, half * 2, 24);
  else shape.arc(middle, middle, half, 0, Math.PI * 2);
  ctx.fillStyle = roleColours[role];
  ctx.fill(shape);
  // Lit from above, like everything else in the scene.
  const light = ctx.createLinearGradient(0, middle - half, 0, middle + half);
  light.addColorStop(0, "rgba(255,255,255,0.28)");
  light.addColorStop(0.45, "rgba(255,255,255,0)");
  light.addColorStop(1, "rgba(7,42,46,0.28)");
  ctx.fillStyle = light;
  ctx.fill(shape);
  ctx.strokeStyle = "#fbfcfa";
  ctx.lineWidth = 9;
  ctx.stroke(shape);
  const glyph = 60;
  ctx.save();
  ctx.translate(middle - glyph / 2, middle - glyph / 2);
  ctx.scale(glyph / 24, glyph / 24);
  ctx.lineWidth = 2.1;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(new Path2D(icons[icon]));
  ctx.restore();
}

/** All pin heads next to each other, in the order of `categoryIds`. */
export function drawHeads() {
  const canvas = document.createElement("canvas");
  canvas.width = CELL * categoryIds.length;
  canvas.height = CELL;
  const ctx = canvas.getContext("2d")!;
  categoryIds.forEach((id, i) => {
    ctx.save();
    ctx.translate(i * CELL, 0);
    drawHead(ctx, id);
    ctx.restore();
  });
  return canvas;
}

/** The radar beam, brightest along its leading edge, which points north. null in browsers that cannot draw it. */
export function drawBeam(): string | null {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx || !("createConicGradient" in ctx)) return null;
  const sweep = ctx.createConicGradient(-Math.PI / 2, size / 2, size / 2);
  sweep.addColorStop(0, "rgba(246,174,45,0)");
  sweep.addColorStop(0.72, "rgba(246,174,45,0)");
  sweep.addColorStop(0.995, "rgba(246,174,45,0.72)");
  sweep.addColorStop(1, "rgba(246,174,45,0)");
  ctx.fillStyle = sweep;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  return canvas.toDataURL("image/png");
}

/** A spot that has been tapped but not searched. */
export function maybePin() {
  const el = document.createElement("div");
  el.innerHTML = `<svg width="38" height="48" viewBox="0 0 38 48" aria-hidden="true"><path d="M19 46C14 36 3 30 3 18.5a16 16 0 0 1 32 0C35 30 24 36 19 46Z" fill="#fbfcfa" stroke="#0b3b40" stroke-width="2.6" stroke-dasharray="5 4"/><circle cx="19" cy="18.5" r="5.5" fill="#0b3b40"/></svg>`;
  el.style.pointerEvents = "none";
  return el;
}

/** Your shop. It is part of the page, not of the picture, so nothing on the map can cover it. */
export function shopPin() {
  const el = document.createElement("div");
  el.innerHTML = `<svg width="46" height="57" viewBox="0 0 46 57" aria-hidden="true"><path d="M23 55C17 43 3 36 3 22.5a20 20 0 0 1 40 0C43 36 29 43 23 55Z" fill="#f6ae2d" stroke="#0b3b40" stroke-width="2.6"/><g transform="translate(12 11.5) scale(0.917)" fill="none" stroke="#0b3b40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons.store}"/></g></svg>`;
  el.style.pointerEvents = "none";
  return el;
}
