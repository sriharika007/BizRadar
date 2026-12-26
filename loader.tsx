"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { canRender3D, giveUp3D } from "@/lib/quality";
import { sceneProgress, sceneReady } from "@/lib/scene";
import { Logo } from "./logo";

/** Longest the loading screen may stay, in milliseconds since the page was asked for. */
const LIMIT = process.env.NODE_ENV === "development" ? 30_000 : 6500;
/** The 3D code should have arrived this long after React took over. If not, the line is slow: do not wait for it. */
const ARRIVAL = process.env.NODE_ENV === "development" ? 20_000 : 2600;
/** The logo has landed in the header by now, in milliseconds after the page opens. */
const LANDED = 1080;

/** Only the first page of a visit is covered. Later the still picture stands in while the scene is rebuilt. */
let seen = false;

interface Hatch {
  /** Set by the script in the layout, which can open the page before React has loaded. */
  bizOpen?: ReturnType<typeof setTimeout>;
}

/**
 * Covers the first page while its 3D scene is built. The logo waits in the
 * middle, then glides to its place in the header as the page appears. It is
 * plain HTML and CSS, so it shows before any script has loaded.
 */
export function Loader() {
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const [gone, setGone] = useState(() => seen);

  useLayoutEffect(() => {
    seen = true;
    const el = root.current;
    // Hidden by the stylesheet when reduced motion is asked for.
    if (!el || getComputedStyle(el).display === "none") return;
    clearTimeout((window as Hatch).bizOpen);
    const taken = performance.now();
    let leaving = 0;

    const show = (done: number) => {
      if (fill.current) fill.current.style.transform = `translate3d(${(done - 1) * 100}%,0,0)`;
    };
    const leave = () => {
      clearInterval(watch);
      show(1);
      const home = document.querySelector(".header-logo")?.getBoundingClientRect();
      if (home) el.style.setProperty("--landing", `${home.top + home.height / 2}px`);
      el.dataset.done = "";
      leaving = window.setTimeout(() => setGone(true), LANDED);
    };
    const check = () => {
      const now = performance.now();
      show(sceneProgress());
      if (sceneReady()) return leave();
      if (!canRender3D() || now > LIMIT || (now - taken > ARRIVAL && sceneProgress() === 0)) {
        giveUp3D();
        leave();
      }
    };
    // Already opened by the script in the layout.
    if ("done" in el.dataset) giveUp3D();
    const watch = window.setInterval(check, 80);

    // The page underneath should not scroll away unseen.
    const still = (e: Event) => e.preventDefault();
    el.addEventListener("wheel", still, { passive: false });
    el.addEventListener("touchmove", still, { passive: false });
    return () => {
      clearInterval(watch);
      clearTimeout(leaving);
      el.removeEventListener("wheel", still);
      el.removeEventListener("touchmove", still);
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={root} id="loader" role="status" className="loader" suppressHydrationWarning>
      <span className="sr-only">Loading</span>
      <div className="loader-veil" />
      {/* Three boxes, so sideways, upward and shrinking can each move at their own pace. */}
      <div className="loader-lift" aria-hidden>
        <div className="wrap">
          <div className="loader-slide">
            <div className="loader-logo">
              <Logo size="" />
              <div className="loader-line">
                <i className="loader-creep" />
                <i ref={fill} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <noscript>
        <style>{".loader{display:none}.header-logo{opacity:1!important}"}</style>
      </noscript>
    </div>
  );
}
