"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { use3D, useMounted } from "@/lib/hooks";
import { giveUp3D, inspectDevice } from "@/lib/quality";
import { cue, onScene, reportProgress, sceneReady } from "@/lib/scene";
import { cn } from "@/lib/utils";

const frames = [
  { src: "/images/street-around.webp", label: "Look at the street around it", alt: "A model of the streets around the shop. A radar beam picks out competitors in pink and places that bring customers in blue." },
  { src: "/images/street-open.webp", label: "Then decide", alt: "The same shop, open, with marigold garlands and a board that says your shop in Telugu and English." },
];

/**
 * A shop to let. As the page scrolls, the view lifts, the street grows around it
 * and a radar finds who is there. Only then does the shutter go up.
 */
export function Hero({ stills }: { stills: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const enabled = use3D();
  const mounted = useMounted();
  const ready = useSyncExternalStore(onScene, sceneReady, () => false);
  const live = ready && enabled;

  useEffect(() => {
    if (!enabled) return;
    const stop = new AbortController();
    void (async () => {
      try {
        const [{ openStage }] = await Promise.all([import("@/lib/three/stage"), inspectDevice()]);
        reportProgress(0.15);
        // The device may have turned out to be too weak a moment ago.
        if (!stop.signal.aborted && slot.current) await openStage(slot.current, stop.signal);
      } catch (error) {
        if (stop.signal.aborted) return;
        console.warn("The 3D street did not start, so pictures are shown instead.", error);
        giveUp3D();
      }
    })();
    return () => stop.abort();
  }, [enabled]);

  useGSAP(
    () => {
      if (!enabled || !stage.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const height = section.current!.offsetHeight;
      const at = scrollY;
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage.current,
          start: "top top",
          end: "+=280%",
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
        },
      });
      // The scene follows the smoothed timeline, not the raw scroll.
      tl.fromTo(cue, { hero: 0 }, { hero: 1, duration: 1 }, 0)
        .fromTo("[data-type]", { "--w": 80 }, { "--w": 94, duration: 0.22, ease: "power1.in" }, 0.04)
        .to("[data-type]", { autoAlpha: 0, duration: 0.05 }, 0.21)
        .to("[data-lede]", { autoAlpha: 0, duration: 0.05 }, 0.21)
        .fromTo("[data-say=around]", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.3)
        .to("[data-say=around]", { autoAlpha: 0, duration: 0.05 }, 0.68)
        .fromTo("[data-mist]", { opacity: 0 }, { opacity: 1, duration: 0.08 }, 0.8)
        .fromTo("[data-say=decide]", { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.86);
      // Pinning makes the hero taller. After a reload further down, stay with what was in view.
      tl.scrollTrigger!.refresh();
      const grown = section.current!.offsetHeight - height;
      if (grown > 0 && at >= height) scrollTo({ top: at + grown, behavior: "instant" });
      return () => {
        cue.hero = 0;
      };
    },
    { scope: section, dependencies: [enabled], revertOnUpdate: true },
  );

  return (
    <section
      ref={section}
      aria-label="Introduction"
      className="overflow-x-clip"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        cue.pointer.x = (e.clientX / innerWidth) * 2 - 1;
        cue.pointer.y = (e.clientY / innerHeight) * 2 - 1;
      }}
    >
      <div ref={stage} className="relative h-svh min-h-[34rem] overflow-hidden side:min-h-88">
        <div className={cn("absolute inset-0 transition-opacity duration-300", live && "opacity-0")}>{stills}</div>
        <div ref={slot} className={cn("pointer-events-none absolute inset-0 transition-opacity duration-300", !live && "opacity-0")} />

        {/* Behind the last words the street is hazy, so they can be read. */}
        <div data-mist aria-hidden className="absolute inset-y-0 left-0 hidden w-[58%] bg-linear-to-r from-ground from-45% to-transparent opacity-0 side:block" />

        <div className="wrap absolute inset-0">
          <h1
            data-type
            className="absolute inset-x-(--gutter) inset-y-0 leading-[0.86] font-[660] tracking-[-0.04em] whitespace-nowrap [--w:80] [font-stretch:calc(var(--w)*1%)] side:inset-y-auto side:top-[44%] side:right-auto side:-translate-y-1/2 side:text-[min(8.2vw,17svh,9.5rem)]"
          >
            <span className="absolute top-[5.5rem] left-0 block text-[min(17.5vw,9svh,9rem)] side:static side:text-[1em]">Look around</span>{" "}
            <span className="absolute right-0 bottom-[12.75rem] block text-[min(15vw,8svh,8rem)] side:static side:text-[1em]">
              before you <br className="hidden side:block" />
              sign.
            </span>
          </h1>

          {enabled && (
            <div className="absolute inset-x-(--gutter) top-24 side:top-[46%] side:max-w-[24rem] side:-translate-y-1/2">
              <div data-say="around" className="invisible opacity-0">
                <p className="heading-lg">See who is already there</p>
                <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2 side:flex-col">
                  <li className="flex items-center gap-3">
                    <span aria-hidden className="size-4 rounded-full bg-rival" />
                    Sells the same
                  </li>
                  <li className="flex items-center gap-3">
                    <span aria-hidden className="size-4 rounded-[3px] bg-demand" />
                    Brings customers
                  </li>
                </ul>
              </div>
              <div data-say="decide" className="invisible absolute inset-x-0 top-0 opacity-0">
                <p className="heading-lg">Then decide</p>
                <p className="mt-4 max-w-[30ch]">With the rent tested, the risks written down, and nothing guessed.</p>
              </div>
            </div>
          )}
        </div>

        <div className="wrap absolute inset-x-0 bottom-6 flex flex-col gap-4 side:bottom-9 side:flex-row side:items-end side:justify-between side:gap-10">
          <p data-lede className="max-w-[40ch] leading-snug side:lede side:leading-snug">
            Pick a business and a street. See who already trades there, who might walk in, and whether your budget survives a bad month.
          </p>
          <div className="flex gap-3">
            <ButtonLink href="/login/?new=1" size="pair">
              Create account
            </ButtonLink>
            <ButtonLink href="/login/" size="pair" tone="float">
              Log in
            </ButtonLink>
          </div>
        </div>
      </div>

      {/* Reduced motion or no WebGL: the same story in still frames. */}
      {mounted && !enabled && (
        <div className="wrap grid gap-10 py-16 md:grid-cols-2">
          {frames.map((frame) => (
            <figure key={frame.src}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a fixed file, already in its final size */}
              <img src={frame.src} alt={frame.alt} width={1600} height={1000} loading="lazy" className="w-full bg-ground-deep" />
              <figcaption className="mt-4 heading-sm">{frame.label}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

/** The first frame as a picture. It paints before any script, and stays where there is no WebGL. */
export function HeroStills() {
  return (
    <picture>
      <source media="(min-aspect-ratio: 23/20)" srcSet="/images/street-wide.webp" />
      <img src="/images/street-tall.webp" alt="A closed shop with a board that says to let in English and Telugu. A small robot stands beside the door." fetchPriority="high" className="absolute inset-0 size-full object-contain" />
    </picture>
  );
}
