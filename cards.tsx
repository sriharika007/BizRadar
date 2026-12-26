"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { metres } from "@/lib/format";
import { categories, onGoogleMaps, streetView, type Place } from "@/lib/places";
import { cn } from "@/lib/utils";

/** Rises from the thumb on a phone, sits in the corner on a wide screen. */
export function WorldCard({ title, onClose, children, mark, className }: { title: string; onClose: () => void; children: ReactNode; mark?: "rival" | "demand" | "other" | "shop"; className?: string }) {
  return (
    <section
      aria-label={title}
      className={cn("pointer-events-auto absolute inset-x-3 bottom-[calc(1.75rem+env(safe-area-inset-bottom))] z-10 max-h-[min(70svh,34rem)] animate-arrive overflow-y-auto bg-paper p-5 text-ink shadow-[0_4px_24px_rgb(7_42_46/0.28)] sm:right-auto sm:w-96 lg:right-5 lg:bottom-23 lg:left-auto short:right-3 short:left-auto short:max-h-[calc(100svh-4.5rem)] short:w-84 short:p-4", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 aria-live="polite" className="flex items-start gap-2.5 heading-sm">
          {mark && mark !== "other" && <span aria-hidden className={cn("mt-[0.3em] size-3.5 shrink-0", mark === "rival" ? "rounded-full bg-rival" : mark === "demand" ? "bg-demand" : "rounded-full bg-marigold ring-2 ring-ink")} />}
          {title}
        </h2>
        <button type="button" onClick={onClose} className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/8">
          <Icon name="close" />
          <span className="sr-only">Close</span>
        </button>
      </div>
      {children}
    </section>
  );
}

interface PlaceCardProps {
  place: Place;
  /** Metres from Scout and from the shop. */
  away: number;
  fromShop: number | null;
  onGo: (how: "walk" | "fly") => void;
  onClose: () => void;
  tour?: { at: number; of: number; onStep: (by: 1 | -1) => void };
}

export function PlaceCard({ place, away, fromShop, onGo, onClose, tour }: PlaceCardProps) {
  const { one, role } = categories[place.category];
  const here = away < 25;
  return (
    <WorldCard title={place.name} mark={role} onClose={onClose}>
      <p className="mt-1 small text-muted">
        {one}
        {place.kind && `, mapped as ${place.kind}`}
      </p>
      <p className="mt-3 small">
        {fromShop !== null && `${metres(fromShop)} from your shop. `}
        {!place.sure && "Not confirmed: the listing may be out of date."}
      </p>
      {!here && (
        <div className="mt-4 flex gap-2">
          <Button size="sm" className="flex-1" onClick={() => onGo("walk")}>
            <Icon name="walk" className="size-4.5" />
            Walk there
          </Button>
          <Button size="sm" tone="outline" className="flex-1" onClick={() => onGo("fly")}>
            <Icon name="rocket" className="size-4.5" />
            Fly there
          </Button>
        </div>
      )}
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 small">
        <a href={streetView(place)} target="_blank" rel="noreferrer" className="py-1 text-link">
          Real photo in Street View
        </a>
        <a href={onGoogleMaps(place)} target="_blank" rel="noreferrer" className="py-1 text-link">
          Google Maps
        </a>
      </p>
      {tour && (
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
          <Button size="sm" tone="outline" disabled={tour.at === 0} onClick={() => tour.onStep(-1)}>
            Previous
          </Button>
          <span className="small tabular-nums">
            {tour.at + 1} of {tour.of}
          </span>
          <Button size="sm" onClick={() => (tour.at + 1 < tour.of ? tour.onStep(1) : onClose())}>
            {tour.at + 1 < tour.of ? "Next" : "Finish"}
          </Button>
        </div>
      )}
    </WorldCard>
  );
}

export function HelpCard({ touch, onClose }: { touch: boolean; onClose: () => void }) {
  return (
    <WorldCard title="Getting around" onClose={onClose}>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 small">
        {(touch
          ? [
              ["Walk", "Push the circle. All the way to run"],
              ["Look", "Drag the picture"],
              ["Closer", "Pinch, right into Scout's eyes"],
              ["Fly", "Tap the rocket, then the arrows"],
              ["Shops", "Tap a sign or a marker"],
              ["Map", "Tap the round map to see the whole town"],
            ]
          : [
              ["W A S D", "Walk, or use the arrow keys"],
              ["Shift", "Go faster"],
              ["Mouse", "Click the picture, then move the mouse to look around. Esc or M frees it. Dragging works too"],
              ["Wheel", "Closer or further away"],
              ["Space, C", "Fly higher, lower"],
              ["F", "Take off or land"],
              ["V", "See through Scout's eyes"],
              ["Click", "Read a sign or a marker, or your own shop to change it"],
              ["N", "Open the whole map"],
            ]
        ).map(([key, does]) => (
          <div key={key} className="contents">
            <dt className="font-semibold">{key}</dt>
            <dd>{does}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-5 border-t border-line pt-4 font-semibold">What is real here</h3>
      <p className="mt-1.5 small text-muted">
        Streets, building outlines and shops come from OpenStreetMap and Overture Maps, the ground from Esri satellite pictures. Most building heights are estimates. The walls, people and traffic are drawn by us and count for nothing in the score.
      </p>
    </WorldCard>
  );
}
