"use client";

import { useEffect, useRef, useState } from "react";
import { openPortrait, type PortraitStage } from "@/lib/three/portrait";
import { ScoutFace } from "./face";

/** Scout in 3D: follows the pointer, listens, and looks down at each new answer. */
export function ScoutPortrait({ mood, beat }: { mood: "calm" | "listening"; beat: number }) {
  const slot = useRef<HTMLDivElement>(null);
  const stage = useRef<PortraitStage>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      stage.current = openPortrait(slot.current!);
    } catch (error) {
      console.warn("Scout is shown flat:", error);
      queueMicrotask(() => setFailed(true));
    }
    return () => {
      stage.current?.close();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    stage.current?.setListening(mood === "listening");
  }, [mood]);
  useEffect(() => {
    if (beat) stage.current?.glance();
  }, [beat]);

  if (failed) return <ScoutFace className="mx-auto h-full w-24 py-4" />;
  // Tapping only makes Scout wave, so nothing is lost without it.
  return <div ref={slot} onPointerDown={() => stage.current?.wave()} className="size-full animate-arrive" />;
}
