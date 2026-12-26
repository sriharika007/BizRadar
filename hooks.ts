"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { canRender3D, onDevice } from "./quality";

const noop = () => () => {};

export function useMedia(query: string, serverValue = false) {
  return useSyncExternalStore(
    (notify) => {
      const mq = matchMedia(query);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => matchMedia(query).matches,
    () => serverValue,
  );
}

export const usePrefersReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");
export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True after hydration. */
export const useMounted = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export function useScrolledPast(px: number) {
  return useSyncExternalStore(
    (notify) => {
      addEventListener("scroll", notify, { passive: true });
      return () => removeEventListener("scroll", notify);
    },
    () => scrollY > px,
    () => false,
  );
}

/** Resolves once the page has loaded and the browser has a quiet moment. */
export function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    const queue = () => {
      // Safari has no requestIdleCallback.
      if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout: 2500 });
      else setTimeout(resolve, 400);
    };
    if (document.readyState === "complete") queue();
    else addEventListener("load", queue, { once: true });
  });
}

/** Turns true at that moment. Anything below the hero waits for it before setting up motion. */
export function useSettled() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let live = true;
    void whenIdle().then(() => live && setSettled(true));
    return () => {
      live = false;
    };
  }, []);
  return settled;
}

/** Whether to lay the page out for 3D. False on the server. */
export function use3D() {
  const reduced = usePrefersReducedMotion();
  const capable = useSyncExternalStore(onDevice, canRender3D, () => false);
  return capable && !reduced;
}

/** Whether an element is on screen, or close to it. */
export function useInView(ref: RefObject<Element | null>, margin = "0px") {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return inView;
}

/** Follows a number smoothly, so a change can be seen happening. */
export function useGlide(target: number, ms = 450) {
  const [shown, setShown] = useState(target);
  const at = useRef(target);
  useEffect(() => {
    const from = at.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = prefersReducedMotion() ? 1 : Math.min(1, (now - start) / ms);
      at.current = from + (target - from) * (1 - (1 - t) ** 3);
      setShown(at.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return shown;
}

/** The same for several numbers at once. */
export function useGlides(targets: number[], ms = 700) {
  const [shown, setShown] = useState(targets);
  const at = useRef(targets);
  const key = targets.join();
  useEffect(() => {
    const to = key.split(",").map(Number);
    const from = to.map((_, i) => at.current[i] ?? 0);
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = prefersReducedMotion() ? 1 : Math.min(1, (now - start) / ms);
      const eased = 1 - (1 - t) ** 3;
      at.current = to.map((goal, i) => from[i]! + (goal - from[i]!) * eased);
      setShown(at.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, ms]);
  return shown;
}

/** The width of an element, kept up to date. 0 until measured. */
export function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry?.contentRect.width ?? 0)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}
