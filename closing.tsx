"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useSettled } from "@/lib/hooks";

/** Last words, filling out to their full width above the whole street. */
export function Closing() {
  const root = useRef<HTMLElement>(null);
  const settled = useSettled();
  useGSAP(
    () => {
      if (!settled || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.registerPlugin(ScrollTrigger);
      const trigger = root.current;
      gsap.fromTo("[data-street]", { scale: 1.18, yPercent: 6 }, { scale: 1, yPercent: 0, ease: "none", scrollTrigger: { trigger, start: "top bottom", end: "bottom bottom", scrub: true } });
      gsap.fromTo("[data-words]", { "--w": 75 }, { "--w": 104, ease: "none", scrollTrigger: { trigger, start: "top 75%", end: "bottom bottom", scrub: 0.6 } });
    },
    { scope: root, dependencies: [settled] },
  );

  return (
    <section ref={root} className="overflow-hidden bg-ground-deep">
      <div className="relative z-10 wrap flex flex-col gap-9 pt-[clamp(4rem,8vw,7rem)] lg:flex-row lg:items-end lg:justify-between">
        <h2 data-words className="max-w-[9ch] text-[clamp(3.25rem,10.4vw,10rem)] leading-[0.86] font-[650] tracking-[-0.045em] [--w:104] [font-stretch:calc(var(--w)*1%)]">
          Know first. Sign after.
        </h2>
        <div className="flex flex-wrap gap-3 lg:shrink-0 lg:pb-4">
          <ButtonLink href="/login/?new=1" size="lg">
            Check your first spot
          </ButtonLink>
        </div>
      </div>
      <div className="-mt-[14vw] -mb-[4vw] md:-mt-[10vw] lg:-mt-[9vw]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed file, already in its final size */}
        <img
          data-street
          src="/images/street-front.webp"
          alt="The shop from across the road, open, between its neighbours"
          width={2400}
          height={900}
          loading="lazy"
          className="block h-[max(21rem,37.5vw)] w-full origin-bottom object-cover object-[52%_100%]"
        />
      </div>
    </section>
  );
}
