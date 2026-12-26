import * as THREE from "three";
import { getQuality } from "../quality";
import { cue, reportProgress, setSceneReady } from "../scene";
import { chase, disposeAll } from "./parts";
import { buildStreet, lookAcross } from "./street";

/** If frames run slow, the picture is drawn a little smaller, step by step, until they do not. */
const STEPS = [1, 0.85, 0.72, 0.6, 0.5];
const SLOW_MS = 21;
const SAMPLE = 32;
let level = 0;

/** Runs the street in a canvas inside `slot`. Resolves once it has been drawn and is safe to show. */
export async function openStage(slot: HTMLElement, signal: AbortSignal) {
  const quality = getQuality();
  reportProgress(0.25);
  const street = await buildStreet(quality);
  if (signal.aborted) return disposeAll(street.scene);
  reportProgress(0.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement;
  canvas.className = "block size-full";
  canvas.setAttribute("aria-hidden", "true");

  let frame = 0;
  /** What to stop watching when the stage closes. It can close before anything is watched. */
  const watching: { disconnect: () => void }[] = [];
  let width = 1;
  let height = 1;
  const fit = () => {
    width = Math.max(1, slot.clientWidth);
    height = Math.max(1, slot.clientHeight);
    renderer.setPixelRatio(Math.max(0.6, Math.min(devicePixelRatio, quality.dpr) * STEPS[level]!));
    renderer.setSize(width, height, false);
  };
  fit();

  const { scene, camera } = street;
  let progress = cue.hero;
  const pointer = { x: 0, y: 0 };
  let time = 0;
  const draw = (p: number, dt: number) => {
    time += dt;
    pointer.x = chase(pointer.x, cue.pointer.x, 4, dt);
    pointer.y = chase(pointer.y, cue.pointer.y, 4, dt);
    street.update(p, time, dt, pointer, width / height);
    renderer.render(scene, camera);
  };

  // Meet every material and picture now, not while someone is scrolling.
  street.update(0.56, 0, 0, pointer, width / height);
  await renderer.compileAsync(scene, camera);
  if (signal.aborted) return close();
  for (const [i, p] of [0.56, 1, progress].entries()) {
    draw(p, 0);
    reportProgress(0.6 + i * 0.13);
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (signal.aborted) return close();
  }
  slot.append(canvas);

  let before = 0;
  let visible = true;
  let sum = 0;
  let count = 0;
  let skip = 12;
  function govern(ms: number) {
    // Waking up or switching tabs is not slowness.
    if (ms > 120) {
      sum = count = 0;
      skip = 6;
      return;
    }
    if (skip-- > 0) return;
    sum += ms;
    if (++count < SAMPLE) return;
    const average = sum / count;
    sum = count = 0;
    if (average > SLOW_MS && level < STEPS.length - 1) {
      level = Math.min(STEPS.length - 1, level + (average > 34 ? 2 : 1));
      skip = 10;
      fit();
    }
  }
  const tick = (now: number) => {
    const ms = now - before;
    before = now;
    govern(ms);
    const dt = Math.min(0.05, ms / 1000);
    // Scrolling is already smoothed by the page, so this only takes the edge off.
    progress = Math.abs(cue.hero - progress) < 0.0004 ? cue.hero : chase(progress, cue.hero, 14, dt);
    draw(progress, dt);
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    const on = visible && !document.hidden;
    if (on && !frame) {
      before = performance.now();
      skip = 6;
      frame = requestAnimationFrame(tick);
    } else if (!on) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    run();
  });
  seen.observe(slot);
  const sized = new ResizeObserver(() => {
    fit();
    draw(progress, 0);
  });
  sized.observe(slot);
  watching.push(seen, sized);
  document.addEventListener("visibilitychange", run);
  canvas.addEventListener("webglcontextlost", () => setSceneReady(false));

  function close() {
    cancelAnimationFrame(frame);
    watching.forEach((w) => w.disconnect());
    document.removeEventListener("visibilitychange", run);
    canvas.remove();
    disposeAll(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    setSceneReady(false);
  }
  signal.addEventListener("abort", close, { once: true });

  if (process.env.NODE_ENV === "development") {
    // Used by scripts/render-pictures.py. Not part of the finished site.
    (window as unknown as { bizStill: unknown }).bizStill = (p: number, w: number, h: number, across?: boolean) => {
      visible = false;
      run();
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      street.update(p, 1.2, 0, { x: 0, y: 0 }, w / h);
      for (let i = 0; i < 40; i++) street.update(p, 1.2, 0.05, { x: 0, y: 0 }, w / h);
      if (across) lookAcross(camera, w / h);
      renderer.render(scene, camera);
      return canvas.toDataURL("image/png");
    };
  }
  setSceneReady(true);
}
