"use client";

import { LazyMotion, MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { whenIdle } from "@/lib/hooks";

const features = () =>
  whenIdle()
    .then(() => import("@/lib/motion-features"))
    .then((module) => module.default);

/** Loads the animation engine after the page is usable. Use `m.div`, not `motion.div`. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={features} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
