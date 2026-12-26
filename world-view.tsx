"use client";

import { Dialog } from "radix-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScoutFace } from "@/components/scout/face";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/data/icons";
import { goToStep } from "@/components/check/go";
import { metres, num } from "@/lib/format";
import { prefersReducedMotion, useMedia } from "@/lib/hooks";
import { around, baseOf, categories, REACH, runSearch, whenFound, type Found } from "@/lib/places";
import { emptyPlan } from "@/lib/plan/defaults";
import { scoreLocation } from "@/lib/plan/score";
import { getPlan, moveShop, updatePlan } from "@/lib/plan/store";
import type { Plan, ShopLook } from "@/lib/plan/types";
import { canRender3D, inspectDevice } from "@/lib/quality";
import { openScout, useScoutOpen } from "@/lib/scout/open";
import { cn } from "@/lib/utils";
import { useView } from "@/lib/view";
import { bestSpot, SEARCH } from "@/lib/world/best";
import { testStrength } from "@/lib/world/level";
import { loadTown } from "@/lib/world/load";
import { clearErrand, useErrand } from "@/lib/world/open";
import type { Hour } from "@/lib/world/sky";
import type { Town } from "@/lib/world/town";
import type { Stand } from "@/lib/world/marks";
import type { Now, World } from "@/lib/world/world";
import { BigMap } from "./big-map";
import { HelpCard, PlaceCard, WorldCard } from "./cards";
import { Compass } from "./compass";
import { HereCard } from "./here-card";
import { MiniMap } from "./mini-map";
import { PlaceShop } from "./place-shop";
import { LiftButton, ThumbStick } from "./stick";

interface Open {
  world: World;
  town: Town;
  found: Found | null;
}
type Phase = "loading" | "open" | "failed" | "unsupported";
type Card = { kind: "place"; key: string } | { kind: "tour"; keys: string[]; at: number } | { kind: "placing"; at: Stand; look: ShopLook } | { kind: "opened"; before: Pick<Plan, "area" | "lat" | "lon" | "counted" | "shop"> } | { kind: "help" } | null;

/** What the page needs to know about Scout, in steps large enough not to redraw all the time. */
interface Where {
  x: number;
  z: number;
  high: number;
  flying: boolean;
  aloft: boolean;
  following: boolean;
  eyes: boolean;
  edge: boolean;
  road: string | null;
  left: number | null;
}
const coarse = (n: Now): Where => ({
  x: Math.round(n.x / 5) * 5,
  z: Math.round(n.z / 5) * 5,
  high: n.aloft ? Math.round(n.y / 2) * 2 : 0,
  flying: n.flying,
  aloft: n.aloft,
  following: n.following,
  eyes: n.eyes,
  edge: n.edge,
  road: n.road,
  left: n.left === null ? null : Math.round(n.left / 10) * 10,
});
const same = (a: Where, b: Where) => (Object.keys(a) as (keyof Where)[]).every((k) => a[k] === b[k]);

const hours: Record<Hour, { next: Hour; icon: IconName; say: string }> = {
  day: { next: "evening", icon: "sun", say: "Make it evening" },
  evening: { next: "night", icon: "sunset", say: "Make it night" },
  night: { next: "day", icon: "moon", say: "Make it day" },
};
/** Further than this, Scout flies. */
const WALKABLE = 260;
/** Closer than this, the shop that is there gets changed. Further away, a new spot is offered. */
const BESIDE = 18;

export default function WorldView({ onClose }: { onClose: () => void }) {
  const slot = useRef<HTMLDivElement>(null);
  const { plan, opening } = useView();
  // The square of the map that stays for the whole visit, even when the shop moves out of it.
  const [base] = useState(() => baseOf(getPlan()));
  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState(0);
  const [facts, setFacts] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [where, setWhere] = useState<Where | null>(null);
  const [card, setCard] = useState<Card>(null);
  const [going, setGoing] = useState<{ key: string | null; name: string } | null>(null);
  const [hour, setHour] = useState<Hour>("day");
  const [note, setNote] = useState<string | null>(null);
  const [tip, setTip] = useState(true);
  const [map, setMap] = useState(false);
  /** The mouse turns the view without a button pressed. */
  const [holding, setHolding] = useState(false);
  const touch = useMedia("(pointer: coarse)");
  const talking = useScoutOpen();
  const errand = useErrand();
  const arrive = useRef<() => void>(() => {});
  const press = useRef<(code: string) => void>(() => {});
  const own = useRef<() => void>(() => {});

  useEffect(() => {
    const stop = new AbortController();
    void (async () => {
      try {
        await inspectDevice();
        if (stop.signal.aborted) return;
        if (!canRender3D()) return setPhase("unsupported");
        // The graphics chip is timed while the town is still on its way.
        void testStrength();
        const now = getPlan();
        void runSearch(now);
        const [{ createWorld }, town, found] = await Promise.all([import("@/lib/world/world"), loadTown(base), whenFound()]);
        if (stop.signal.aborted) return;
        setFacts(`${num(town.buildings.length)} buildings${found ? ` and ${num(found.places.length)} places` : ""} from the real map`);
        const at = { x: town.ground.x(now.lon), z: town.ground.z(now.lat) };
        const spots = (found?.places ?? []).map((p) => ({ key: p.key, name: p.named ? p.name : "", kind: p.kind, role: categories[p.category].role, x: p.x, z: p.z }));
        const world = await createWorld(
          slot.current!,
          town,
          { ...at, hour: "day", spots, shop: { ...at, look: now.shop }, descend: !prefersReducedMotion() },
          {
            onProgress: setProgress,
            onNow: (n) => setWhere((was) => (was && same(was, coarse(n)) ? was : coarse(n))),
            onArrive: () => arrive.current(),
            onPick: (key) => setCard(key ? { kind: "place", key } : null),
            onOwn: () => own.current(),
            onStand: (to) => setCard((c) => (c?.kind === "placing" ? { ...c, at: to } : c)),
            onFail: () => setPhase("failed"),
          },
          stop.signal,
        );
        if (!world || stop.signal.aborted) return;
        world.controls.onKey = (code) => press.current(code);
        world.controls.onHold = setHolding;
        setOpen({ world, town, found });
        setPhase("open");
        if (process.env.NODE_ENV !== "production") Object.assign(window, { world, town });
      } catch (error) {
        if (stop.signal.aborted) return;
        console.warn("The 3D town did not open.", error);
        setPhase("failed");
      }
    })();
    return () => stop.abort();
  }, [base, attempt]);

  const go = useCallback(
    (key: string, how?: "walk" | "fly") => {
      const to = open?.world.places.find((p) => p.key === key);
      const place = open?.found?.places.find((p) => p.key === key);
      if (!open || !to || !place) return;
      const far = Math.hypot(to.dx - open.world.walker.at.x, to.dz - open.world.walker.at.z);
      setGoing({ key, name: place.name });
      open.world.guide({ x: to.dx, z: to.dz }, how ?? (far > WALKABLE ? "fly" : "walk"));
      setTip(false);
    },
    [open],
  );

  // Someone asked for a place on the map, in a list or in a talk with Scout.
  useEffect(() => {
    if (!open || !errand) return;
    clearErrand();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the errand comes from outside React
    go(errand);
  }, [open, errand, go]);

  useEffect(() => {
    open?.world.controls.pause(talking || map);
    // Nothing of the town can be seen behind the map, so the device may rest.
    open?.world.rest(map);
  }, [open, talking, map]);

  // The town shows the shop that is being placed, or else the one in the plan.
  const placing = card?.kind === "placing" ? card : null;
  useEffect(() => {
    if (!open) return;
    const { ground } = open.town;
    open.world.setPlacing(placing !== null);
    open.world.setShop(placing?.at ?? open.world.standAt(ground.x(plan.lon), ground.z(plan.lat), plan.shop.turn), placing?.look ?? plan.shop);
  }, [open, placing, plan.lat, plan.lon, plan.shop]);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(setNote, 6000, null);
    return () => clearTimeout(timer);
  }, [note]);

  const travelling = going !== null && (where?.following ?? false);

  /* What this spot is worth, worked out again at every few steps. */
  const cut = where !== null && Math.hypot(where.x, where.z) + plan.radius > REACH;
  const here = useMemo(() => {
    if (!open?.found || !where) return null;
    const seen = around(open.found, where.x, where.z, plan.radius);
    return { around: seen, score: scoreLocation({ ...plan, counted: emptyPlan.counted }, seen.evidence, opening.required) };
  }, [open, where?.x, where?.z, plan, opening.required]); // eslint-disable-line react-hooks/exhaustive-deps -- only the place of Scout counts
  const shop = open ? { x: open.town.ground.x(plan.lon), z: open.town.ground.z(plan.lat) } : null;
  const shopScore = useMemo(() => {
    if (!open?.found) return null;
    const { ground } = open.town;
    return scoreLocation(plan, around(open.found, ground.x(plan.lon), ground.z(plan.lat), plan.radius).evidence, opening.required).value;
  }, [open, plan, opening.required]);

  const placeScore = useMemo(() => {
    if (!open?.found || !placing) return null;
    return scoreLocation({ ...plan, counted: emptyPlan.counted }, around(open.found, placing.at.x, placing.at.z, plan.radius).evidence, opening.required).value;
  }, [open, placing, plan, opening.required]);

  /** Starts placing at `at`, or at the shop when Scout stands beside it, or else in front of Scout. */
  function startPlacing(at?: Stand) {
    if (!open || !shop) return;
    const { world } = open;
    stopGoing();
    setTip(false);
    setNote(null);
    const beside = Math.hypot(shop.x - world.walker.at.x, shop.z - world.walker.at.z) < BESIDE;
    setCard({ kind: "placing", at: at ?? (beside ? world.standAt(shop.x, shop.z, plan.shop.turn) : world.ahead()), look: plan.shop });
  }
  function savePlace() {
    if (!open || !placing) return;
    const { area, lat, lon, counted, shop: look } = getPlan();
    const { at } = placing;
    moveShop(open.town.ground.point(at.x, at.z));
    updatePlan({ shop: { ...placing.look, sign: placing.look.sign.trim(), turn: at.turn } });
    setCard({ kind: "opened", before: { area, lat, lon, counted, shop: look } });
  }
  const turnShop = (by: number) => setCard((c) => (c?.kind === "placing" && c.at.turn !== null ? { ...c, at: { ...c.at, turn: (c.at.turn + by + 360) % 360 } } : c));
  function placeFromMap(x: number, z: number) {
    if (!open) return;
    setMap(false);
    const at = open.world.standOn(x, z);
    open.world.visit(at.x, at.z, at.turn);
    startPlacing(at);
  }
  function takeBack() {
    if (card?.kind !== "opened") return;
    updatePlan(card.before);
    setCard(null);
  }
  function findBest() {
    if (!open?.found || !shop) return setNote("The shops did not load, so there is nothing to compare.");
    const taken = new Set(open.world.places.flatMap((p) => (p.building ? [p.building] : [])));
    const best = bestSpot(open.town, open.found, plan, opening.required, shop, taken);
    if (!best) return setNote(`No spot within ${metres(SEARCH)} has enough on the map for a score. Count competitors on foot, or try another business.`);
    if (shopScore !== null && best.score.value! <= shopScore + 0.5) return setNote("Your shop already has the best score on these main roads.");
    setCard(null);
    setGoing({ key: null, name: "the best score nearby" });
    setTip(false);
    open.world.guide(best, Math.hypot(best.x - open.world.walker.at.x, best.z - open.world.walker.at.z) > WALKABLE ? "fly" : "walk");
    setNote(`This spot scores ${Math.round(best.score.value!)}. Rent and footfall are not in that number.`);
  }
  function tour() {
    if (!open?.found || !shop) return;
    const keys = around(open.found, shop.x, shop.z, plan.radius)
      .places.filter((p) => p.category === "rivals")
      .slice(0, 8)
      .map((p) => p.key);
    if (!keys.length) return setNote(`No competitors are mapped within ${metres(plan.radius)}. That is not proof of none.`);
    setCard({ kind: "tour", keys, at: 0 });
    go(keys[0]!);
  }
  const stopGoing = () => {
    open?.world.guide(null, "show");
    setGoing(null);
  };
  const goFromMap = (x: number, z: number, key: string | null) => {
    if (!open) return;
    setMap(false);
    setCard(null);
    if (key) return go(key);
    setGoing({ key: null, name: "the spot you chose" });
    setTip(false);
    open.world.guide({ x, z }, Math.hypot(x - open.world.walker.at.x, z - open.world.walker.at.z) > WALKABLE ? "fly" : "walk");
  };
  const turnHour = () => {
    const { next } = hours[hour];
    setHour(next);
    open?.world.setHour(next);
  };
  const flip = () => open && open.world.walker.fly(!open.world.walker.flying);
  const swapEyes = () => open?.world.walker.swapEyes();

  useEffect(() => {
    arrive.current = () => {
      const to = going?.key && open?.world.places.find((p) => p.key === going.key);
      if (to) {
        open!.world.walker.lookAt(to.building ? to.dx : to.x, to.building ? to.dz : to.z);
        setCard((c) => (c?.kind === "tour" ? c : { kind: "place", key: to.key }));
      }
      setGoing(null);
    };
    own.current = () => shop && startPlacing(open!.world.standAt(shop.x, shop.z, plan.shop.turn));
    press.current = (code) => {
      if (code === "KeyF") flip();
      else if (code === "KeyV") swapEyes();
      else if (code === "KeyM") open?.world.controls.hold(!holding);
      else if (code === "KeyT") turnHour();
      else if (code === "KeyN") setMap(true);
      else if (code === "KeyQ") turnShop(-15);
      else if (code === "KeyE") turnShop(15);
      else if (code === "KeyH") setCard(card?.kind === "help" ? null : { kind: "help" });
    };
  });

  const shown = card?.kind === "place" ? card.key : card?.kind === "tour" ? card.keys[card.at]! : null;
  const place = shown ? open?.found?.places.find((p) => p.key === shown) : undefined;
  const busy = card !== null;
  const status = where?.edge ? "This is the edge of the town we loaded" : where && where.high > 3 ? `${where.high} m up${where.road ? `, over ${where.road}` : ""}` : (where?.road ?? "A street without a mapped name");

  const tools = (
    <>
      <Tool icon="eye" label={where?.eyes ? "See Scout again" : "See through Scout's eyes"} pressed={where?.eyes} onClick={swapEyes} />
      <Tool icon={hours[hour].icon} label={hours[hour].say} onClick={turnHour} />
      <Tool icon="info" label="Getting around" onClick={() => setCard(card?.kind === "help" ? null : { kind: "help" })} />
      <Tool label="Ask Scout" onClick={openScout} />
    </>
  );

  return (
    <Dialog.Root open onOpenChange={(to) => !to && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          data-fills-screen
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            // The browser uses Escape to free the mouse. The same press should not leave the town as well.
            const controls = open?.world.controls;
            if (controls && (controls.holding || performance.now() - controls.freedAt < 500)) {
              controls.hold(false);
              return e.preventDefault();
            }
            if (!map && !card && !travelling) return;
            e.preventDefault();
            if (map) setMap(false);
            else if (card) setCard(null);
            else stopGoing();
          }}
          className="fixed inset-0 z-45 overflow-hidden bg-ink-deep text-ink outline-none"
        >
          <Dialog.Title className="sr-only">The town in 3D</Dialog.Title>
          <div ref={slot} className="absolute inset-0" />

          {open && phase === "open" && (
            <div className="pointer-events-none absolute inset-0 animate-shade-in [&_button]:pointer-events-auto">
              {/* Top: the way out, the directions, and what this spot is worth. */}
              <div className="absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] flex items-start gap-2.5 lg:inset-x-5 lg:top-5">
                <Button tone="float" size="sm" onClick={onClose} className="shrink-0 max-lg:size-12 max-lg:p-0">
                  <Icon name="back" />
                  <span className="max-lg:sr-only">Back to the map</span>
                </Button>
                <div className="min-w-0 flex-1 bg-ink text-ground lg:absolute lg:left-1/2 lg:w-[min(27rem,calc(100vw-46rem))] lg:-translate-x-1/2 short:max-w-72">
                  <Compass world={open.world} className="h-11 w-full" />
                  <div className="flex items-center gap-3 px-3 pb-1.5 tiny leading-tight">
                    <p className="min-w-0 flex-1 truncate">{status}</p>
                    <QualityMark level={open.world.level.name} />
                  </div>
                </div>
              </div>

              <div className={cn("absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+4.5rem)] right-32 left-3 max-w-72 lg:top-5 lg:right-5 lg:left-auto lg:w-76 short:top-3 short:right-3 short:left-auto short:w-60", placing && "max-lg:hidden")}>
                <HereCard here={here} shop={shopScore} radius={plan.radius} cut={cut} />
                <div className={cn("mt-2 hidden justify-end gap-2 short:flex", busy && "short:hidden")}>{tools}</div>
                <div className="mt-2.5 flex flex-col items-start gap-2 lg:hidden short:hidden">
                  <Chip icon="store" onClick={tour}>
                    Competitors
                  </Chip>
                  <Chip icon="pin" onClick={findBest}>
                    Best spot
                  </Chip>
                </div>
              </div>

              <MiniMap
                world={open.world}
                town={open.town}
                onOpen={() => setMap(true)}
                className="absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+4.5rem)] right-3 size-26 overflow-hidden rounded-full border-3 border-paper bg-ground-deep shadow-[0_2px_10px_rgb(7_42_46/0.3)] lg:top-auto lg:right-auto lg:bottom-5 lg:left-5 lg:size-48 lg:border-4 short:top-18 short:right-auto short:left-3 short:size-24"
              />

              {/* Small tools: beside the thumb on touch screens, along the bottom elsewhere. */}
              <div className={cn("absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+11.75rem)] right-4 flex flex-col gap-2 lg:hidden short:hidden", placing && "hidden")}>{tools}</div>

              {touch && !busy && (
                <>
                  <ThumbStick world={open.world} className="pointer-events-auto absolute bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-4 lg:left-60 short:bottom-7" />
                  <div className="absolute right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-2.5 short:bottom-7 short:flex-row">
                    {where?.flying && (
                      <>
                        <LiftButton world={open.world} way={1} />
                        <LiftButton world={open.world} way={-1} />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={flip}
                      aria-pressed={where?.flying}
                      className={cn("grid size-15 place-items-center rounded-full shadow-[0_2px_10px_rgb(7_42_46/0.3)]", where?.flying ? "bg-ink text-ground" : "bg-paper text-ink")}
                    >
                      <Icon name="rocket" className="size-6" />
                      <span className="sr-only">{where?.flying ? "Land" : "Fly"}</span>
                    </button>
                  </div>
                </>
              )}

              {/* Bottom: the one thing to do here. */}
              <div className={cn("absolute inset-x-3 bottom-[calc(1.9rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-2.5 lg:right-5 lg:left-60 lg:items-start short:left-40 short:right-60", busy && "max-lg:hidden")}>
                {tip && !note && !travelling && !where?.following && <Tip touch={touch} onDone={() => setTip(false)} world={open.world} />}
                <p role="status" className={cn("pointer-events-auto max-w-[44ch] animate-arrive bg-ink px-4 py-2.5 small text-ground empty:hidden", touch && !busy && aboveStick)}>
                  {note}
                </p>
                <div className="flex max-w-full flex-wrap items-center gap-2">
                  {travelling ? (
                    <div className="pointer-events-auto flex min-h-13 max-w-full items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-ground">
                      <span className="min-w-0 truncate" role="status">
                        {where?.flying ? "Flying" : "Walking"} to {going!.name}
                        {where?.left ? `, ${metres(where.left)}` : ""}
                      </span>
                      <Button size="sm" tone="marigold" onClick={stopGoing} className="shrink-0">
                        Stop
                      </Button>
                    </div>
                  ) : (
                    <Button tone="marigold" size="lg" onClick={() => startPlacing()} className="shadow-[0_4px_18px_rgb(7_42_46/0.28)] max-lg:h-13">
                      <Icon name="store" />
                      Place my shop
                    </Button>
                  )}
                  <div className="hidden items-center gap-2 lg:flex">
                    <Button tone="float" size="sm" onClick={flip} aria-pressed={where?.flying} title="F">
                      <Icon name="rocket" className="size-4.5" />
                      {where?.flying ? "Land" : "Fly"}
                    </Button>
                    <Button tone="float" size="sm" onClick={tour} title="Visit the competitors one by one">
                      <Icon name="store" className="size-4.5" />
                      <span className="max-xl:sr-only">Competitors</span>
                    </Button>
                    <Button tone="float" size="sm" onClick={findBest} title="Fly to the best score nearby">
                      <Icon name="pin" className="size-4.5" />
                      <span className="max-xl:sr-only">Best spot</span>
                    </Button>
                    {!touch && <Tool icon="mouse" label="Look around with the mouse" pressed={holding} onClick={() => open.world.controls.hold(!holding)} />}
                    {tools}
                  </div>
                </div>
              </div>

              {holding && (
                <>
                  <span aria-hidden className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full border-2 border-paper bg-ink" />
                  <p role="status" className="absolute top-26 left-1/2 -translate-x-1/2 bg-ink px-4 py-2 small text-ground">
                    Move the mouse to look. <Key>Esc</Key> frees it.
                  </p>
                </>
              )}

              {place && (
                <PlaceCard
                  key={place.key}
                  place={place}
                  away={where ? Math.hypot(place.x - where.x, place.z - where.z) : 0}
                  fromShop={shop && Math.hypot(place.x - shop.x, place.z - shop.z)}
                  onGo={(how) => {
                    go(place.key, how);
                    if (card?.kind === "place") setCard(null);
                  }}
                  onClose={() => setCard(null)}
                  tour={
                    card?.kind === "tour"
                      ? {
                          at: card.at,
                          of: card.keys.length,
                          onStep: (by) => {
                            setCard({ ...card, at: card.at + by });
                            go(card.keys[card.at + by]!);
                          },
                        }
                      : undefined
                  }
                />
              )}
              {card?.kind === "opened" && (
                <WorldCard title="Your shop is here now" mark="shop" onClose={() => setCard(null)}>
                  <p className="mt-2 small text-muted">
                    {shopScore === null ? "There is not enough on the map here for a score yet." : `This spot scores ${Math.round(shopScore)} out of 100. Next, see what rent it can carry.`}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button size="sm" className="col-span-2" onClick={() => goToStep("money")}>
                      Work out the money
                    </Button>
                    <Button size="sm" tone="outline" onClick={() => startPlacing()}>
                      Change it
                    </Button>
                    <Button size="sm" tone="outline" onClick={takeBack}>
                      Undo
                    </Button>
                  </div>
                </WorldCard>
              )}
              {placing && (
                <PlaceShop
                  look={placing.look}
                  onLook={(change) => setCard({ ...placing, look: { ...placing.look, ...change } })}
                  onTurn={turnShop}
                  inWall={placing.at.wall !== null}
                  score={placeScore}
                  touch={touch}
                  onSave={savePlace}
                  onCancel={() => setCard(null)}
                />
              )}
              {card?.kind === "help" && <HelpCard touch={touch} onClose={() => setCard(null)} />}

              <p className="absolute inset-x-0 bottom-0 truncate bg-ink/70 px-3 pt-0.5 pb-[max(0.125rem,env(safe-area-inset-bottom))] text-center text-xs text-ground lg:left-auto">
                Map © OpenStreetMap, Overture Maps. Ground © Esri, Maxar
              </p>
            </div>
          )}

          {map && open && phase === "open" && <BigMap world={open.world} town={open.town} found={open.found} onClose={() => setMap(false)} onGo={goFromMap} onPlace={placeFromMap} />}

          {phase !== "open" && (
            <Cover phase={phase} progress={progress} facts={facts} onClose={onClose} onAgain={() => { setPhase("loading"); setProgress(0); setAttempt((n) => n + 1); }} />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const qualities = { high: { bars: 3, say: "High quality" }, medium: { bars: 2, say: "Medium quality" }, low: { bars: 1, say: "Low quality" } };

/** How finely the town is drawn. The device decides. */
function QualityMark({ level }: { level: World["level"]["name"] }) {
  const { bars, say } = qualities[level];
  return (
    <p className="pointer-events-auto flex shrink-0 items-center gap-1.5" title="Chosen to suit this device">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn("w-1", n <= bars ? "bg-marigold" : "bg-ground/30")} style={{ height: 2 + n * 3 }} />
        ))}
      </span>
      {say}
    </p>
  );
}

function Tool({ icon, label, onClick, pressed }: { icon?: IconName; label: string; onClick: () => void; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn("grid size-11 place-items-center rounded-full shadow-[0_2px_10px_rgb(7_42_46/0.2)] transition-colors duration-300", pressed ? "bg-ink text-ground" : "bg-paper text-ink hover:bg-ground-deep")}
    >
      {icon ? <Icon name={icon} /> : <ScoutFace className="size-7" />}
    </button>
  );
}

function Chip({ icon, onClick, children }: { icon: IconName; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="flex h-11 items-center gap-2 rounded-full bg-paper pr-4 pl-3 text-base font-medium shadow-[0_2px_10px_rgb(7_42_46/0.2)]">
      <Icon name={icon} className="size-4.5" />
      {children}
    </button>
  );
}

/** Keeps a message clear of the thumb stick. On a sideways phone it already sits beside it. */
const aboveStick = "mb-32 short:mb-0";

/** How to move, until the visitor has moved. */
function Tip({ touch, world, onDone }: { touch: boolean; world: World; onDone: () => void }) {
  useEffect(() => {
    const from = world.walker.at.clone();
    const yaw = world.walker.yaw;
    const timer = setInterval(() => {
      if (from.distanceTo(world.walker.at) > 4 || Math.abs(world.walker.yaw - yaw) > 1.2) onDone();
    }, 400);
    return () => clearInterval(timer);
  }, [world, onDone]);
  if (touch) return <p className={cn("bg-ink px-4 py-2.5 text-center small text-ground", aboveStick)}>Push the circle to walk. Drag the picture to look around.</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 bg-ink px-4 py-2.5 small text-ground">
      <span>
        <Key>W</Key> <Key>A</Key> <Key>S</Key> <Key>D</Key> walk
      </span>
      <span>Click the picture, then move the mouse to look</span>
      <span>
        <Key>Shift</Key> faster
      </span>
      <span>
        <Key>Space</Key> fly
      </span>
    </p>
  );
}
const Key = ({ children }: { children: string }) => <kbd className="inline-block min-w-6 rounded-[4px] border border-ground/50 px-1.5 text-center font-sans text-sm leading-5.5">{children}</kbd>;

function Cover({ phase, progress, facts, onClose, onAgain }: { phase: Phase; progress: number; facts: string | null; onClose: () => void; onAgain: () => void }) {
  if (phase === "loading")
    return (
      <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-5 bg-ink-deep px-8 text-center text-ground">
        <ScoutFace className="size-20" />
        <p className="heading-md">Building the town</p>
        <div aria-hidden className="h-1 w-64 max-w-full overflow-hidden bg-ground/20">
          <div className="h-full origin-left bg-marigold transition-transform duration-500 ease-out" style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
        </div>
        <p className="min-h-6 small text-on-dark">{facts}</p>
        <Button tone="outlineDark" size="sm" onClick={onClose}>
          Back to the map
        </Button>
      </div>
    );
  return (
    <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-ink-deep px-8 text-center text-ground">
      <p className="heading-md">{phase === "failed" ? "The 3D town did not open" : "This device cannot draw the 3D town"}</p>
      <p className="max-w-[40ch] text-on-dark">The map, the score and your money plan work the same without it.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        {phase === "failed" && (
          <Button tone="marigold" onClick={onAgain}>
            Try again
          </Button>
        )}
        <Button tone="outlineDark" onClick={onClose}>
          Back to the map
        </Button>
      </div>
    </div>
  );
}
