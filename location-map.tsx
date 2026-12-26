"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/data/icons";
import { metres } from "@/lib/format";
import { findByName, findRoute, type Address, type Route } from "@/lib/geo";
import { prefersReducedMotion, useMedia } from "@/lib/hooks";
import type { Base, Engine, Region } from "@/lib/map/engine";
import { setMapUi, useMapUi } from "@/lib/map/ui";
import { baseOf, categories, onGoogleMaps, placeName, streetView, type Place } from "@/lib/places";
import { getPlan, moveShop } from "@/lib/plan/store";
import { canRender3D, inspectDevice } from "@/lib/quality";
import { loadTown } from "@/lib/world/load";
import { openWorld } from "@/lib/world/open";
import { cn } from "@/lib/utils";
import { useView } from "@/lib/view";

const regionNames: { id: Region; name: string }[] = [
  { id: "world", name: "World" },
  { id: "india", name: "India" },
  { id: "telangana", name: "Telangana" },
  { id: "circle", name: "This spot" },
];
const float = "shadow-[0_2px_10px_rgb(7_42_46/0.18)]";

type Status = "loading" | "ready" | "failed" | "unsupported";

/** The live map with everything that floats on it. Mounted once and kept while other steps are open. */
export function LocationMap({ shown, children }: { shown: boolean; children?: ReactNode }) {
  const canvas = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const [base, setBase] = useState<Base>("street");
  const [tilted, setTilted] = useState(false);
  const [far, setFar] = useState(false);
  const [diving, setDiving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const { plan, search, result } = useView();
  const ui = useMapUi();
  const ready = status === "ready";
  const wide = useMedia("(min-width: 64rem)");

  useEffect(() => {
    const stop = new AbortController();
    let mine: Engine | undefined;
    void (async () => {
      try {
        const { createMap } = await import("@/lib/map/engine");
        if (stop.signal.aborted) return;
        const touch = matchMedia("(pointer: coarse)").matches;
        mine = await createMap(
          canvas.current!,
          {
            onReady: () => setStatus("ready"),
            onFail: () => setStatus("failed"),
            onPick: (key) => setMapUi({ selected: key, candidate: null }),
            onSpot: (at, near) => {
              setHint(near ? null : "Zoom in first, then tap the exact spot of the shop.");
              setMapUi({ selected: null, candidate: near ? at : null });
            },
            onTurning: () => {},
          },
          { start: getPlan(), still: prefersReducedMotion(), touch, sharp: !touch, signal: stop.signal },
        );
        if (stop.signal.aborted) return mine.destroy();
        engine.current = mine;
      } catch (error) {
        if (stop.signal.aborted) return;
        console.warn("The map did not start.", error);
        setStatus("WebGL2RenderingContext" in window ? "failed" : "unsupported");
      }
    })();
    return () => {
      stop.abort();
      mine?.destroy();
      engine.current = null;
    };
  }, [attempt]);

  // The map follows the plan. The camera waits until the map can be seen.
  const { lat, lon, radius } = plan;
  useEffect(() => {
    if (ready) engine.current?.setBase(base);
  }, [ready, base]);
  useEffect(() => {
    // The card at the bottom of a phone covers part of the map.
    if (ready && shown) engine.current?.setInset({ left: 0, bottom: wide ? 0 : 150 });
  }, [ready, shown, wide]);
  useEffect(() => {
    if (!ready || !shown) return;
    engine.current?.resize();
    engine.current?.setSpot({ lat, lon, radius });
  }, [ready, shown, lat, lon, radius]);
  useEffect(() => {
    if (!ready) return;
    if (search.status === "searching") engine.current?.search();
    else if (result) engine.current?.show(result.places);
    else engine.current?.rest();
  }, [ready, search.status, result]);
  useEffect(() => {
    if (ready) engine.current?.pick(ui.selected, true);
  }, [ready, ui.selected]);
  useEffect(() => {
    if (ready) engine.current?.setCandidate(ui.candidate, Boolean(ui.candidate?.label));
  }, [ready, ui.candidate]);

  // Once the map is quiet, fetch the streets of the 3D town, so that it opens sooner.
  const town = baseOf(plan);
  useEffect(() => {
    if (!ready || !shown || search.status !== "ready") return;
    const timer = setTimeout(() => {
      void inspectDevice().then(() => {
        if (canRender3D()) loadTown({ lat: town.lat, lon: town.lon }).catch(() => {});
      });
    }, 2500);
    return () => clearTimeout(timer);
  }, [ready, shown, search.status, town.lat, town.lon]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(setHint, 5000, null);
    return () => clearTimeout(timer);
  }, [hint]);

  function locate() {
    if (!navigator.geolocation) return setHint("This browser cannot share your location.");
    setHint("Finding where you are");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setHint(null);
        setMapUi({ candidate: { lat: coords.latitude, lon: coords.longitude, label: "Where you are now" }, selected: null });
      },
      () => setHint("Your location is not available. Allow it in the browser, or tap the map."),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  }
  function explore(key?: string) {
    if (diving) return;
    if (!engine.current || prefersReducedMotion()) return openWorld(key);
    setDiving(true);
    engine.current.dive(750);
    setTimeout(() => {
      setDiving(false);
      openWorld(key);
    }, 650);
  }

  const place = result?.places.find((p) => p.key === ui.selected) ?? null;
  const card = place ? <PlaceCard key={place.key} place={place} engine={engine} onExplore={() => explore(place.key)} /> : ui.candidate ? <Candidate /> : null;

  return (
    <div role="region" aria-label={`Map around ${placeName(plan)}`} className="absolute inset-0 overflow-hidden bg-ground-deep max-lg:[&_.maplibregl-ctrl-bottom-right]:bottom-34">
      <div ref={canvas} className={cn("absolute! inset-0 transition-opacity duration-700", !ready && "opacity-0")} />

      {status === "loading" && (
        <div className="absolute inset-0 grid place-items-center">
          <p role="status">Loading the map</p>
        </div>
      )}
      {(status === "failed" || status === "unsupported") && (
        <div role="alert" className="absolute inset-0 grid place-items-center p-8 text-center">
          <div className="max-w-[40ch]">
            <p className="heading-sm">{status === "failed" ? "The map did not load" : "This browser cannot draw the map"}</p>
            <p className="mt-2 text-muted">The score, the lists and the money plan still work without it.</p>
            {status === "failed" && (
              <Button
                className="mt-5"
                onClick={() => {
                  setStatus("loading");
                  setAttempt((n) => n + 1);
                }}
              >
                Load the map again
              </Button>
            )}
          </div>
        </div>
      )}

      {ready && (
        <>
          <div className="absolute inset-x-3 top-3 flex items-start gap-2 lg:inset-x-4 lg:top-4">
            <PlaceSearch />
            <div className={cn("ml-auto flex shrink-0 rounded-full bg-paper p-1", float)} role="group" aria-label="Map picture">
              {(["street", "satellite"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={base === id}
                  onClick={() => setBase(id)}
                  className={cn("flex h-9 items-center gap-2 rounded-full px-3 small capitalize transition-colors duration-300", base === id ? "bg-ink text-ground" : "hover:bg-ink/8")}
                >
                  <Icon name={id === "street" ? "map" : "satellite"} className="size-4" />
                  <span className="max-sm:sr-only short:sr-only">{id}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="absolute top-17 right-3 flex flex-col gap-2 lg:top-20 lg:right-4 short:top-3 short:right-26 short:flex-row">
            <MapButton
              icon="tilt"
              label={tilted ? "Look straight down" : "Tilt the map"}
              pressed={tilted}
              onClick={() => {
                setTilted(!tilted);
                engine.current?.setTilt(!tilted);
              }}
            />
            <MapButton icon="locate" label="Go to where I am" onClick={locate} />
            <MapButton icon="globe" label="See from further away" pressed={far} onClick={() => setFar(!far)} />
            <div className={cn("hidden flex-col overflow-hidden rounded-full bg-paper lg:flex", float)}>
              <MapButton bare icon="plus" label="Zoom in" onClick={() => engine.current?.zoom(1)} />
              <MapButton bare icon="minus" label="Zoom out" onClick={() => engine.current?.zoom(-1)} />
            </div>
          </div>
        </>
      )}

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-start gap-2.5 *:pointer-events-auto lg:inset-x-4 lg:bottom-9">
        {hint && (
          <p role="status" className="animate-arrive bg-ink px-4 py-2.5 small text-ground">
            {hint}
          </p>
        )}
        {ready && far && !card && (
          <div className={cn("flex max-w-full animate-arrive overflow-x-auto rounded-full bg-paper p-1", float)} role="group" aria-label="See from further away">
            {regionNames.map((region) => (
              <button key={region.id} type="button" onClick={() => engine.current?.goTo(region.id)} className="h-9 shrink-0 rounded-full px-3.5 small transition-colors hover:bg-ink/8">
                {region.name}
              </button>
            ))}
          </div>
        )}
        {card ?? (
          <>
            <Button tone="marigold" size="lg" onClick={() => explore()} className="shadow-[0_4px_18px_rgb(7_42_46/0.28)] max-lg:h-13 max-lg:px-6">
              <Icon name="walk" className="size-5.5" />
              Explore in 3D
            </Button>
            {children}
          </>
        )}
      </div>
    </div>
  );
}

function MapButton({ icon, label, onClick, pressed, bare }: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; bare?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={cn("grid size-11 place-items-center transition-colors duration-300 focus-visible:-outline-offset-3", pressed ? "bg-ink text-ground hover:bg-ink-deep" : "bg-paper hover:bg-ground-deep", !bare && `rounded-full ${float}`)}
    >
      <Icon name={icon} />
    </button>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="w-full max-w-sm animate-arrive bg-paper p-5 shadow-[0_4px_24px_rgb(7_42_46/0.22)]">{children}</div>;
}

/** A tapped spot becomes the shop only when the person says so. */
function Candidate() {
  const { candidate } = useMapUi();
  if (!candidate) return null;
  return (
    <Card>
      <p className="heading-sm">{candidate.label ?? "Open your shop here?"}</p>
      <p className="mt-1 small text-muted">The score, the competitors and the 3D town move with it.</p>
      <div className="mt-4 flex gap-2">
        <Button
          size="sm"
          onClick={() => {
            moveShop(candidate);
            setMapUi({ candidate: null, selected: null });
          }}
        >
          Check this spot
        </Button>
        <Button size="sm" tone="outline" onClick={() => setMapUi({ candidate: null })}>
          Remove pin
        </Button>
      </div>
    </Card>
  );
}

function PlaceCard({ place, engine, onExplore }: { place: Place; engine: React.RefObject<Engine | null>; onExplore: () => void }) {
  const { plan } = useView();
  const [route, setRoute] = useState<Route | "asking" | { error: string } | null>(null);
  const asked = useRef<AbortController | null>(null);

  // The route belongs to this card, so it leaves the map with it.
  useEffect(() => {
    const at = engine;
    return () => {
      asked.current?.abort();
      at.current?.route(null);
    };
  }, [engine]);

  async function show() {
    const stop = (asked.current = new AbortController());
    setRoute("asking");
    try {
      const found = await findRoute(plan, place, AbortSignal.any([stop.signal, AbortSignal.timeout(12_000)]));
      if (stop.signal.aborted) return;
      setRoute(found);
      engine.current?.route(found.line);
    } catch {
      if (!stop.signal.aborted) setRoute({ error: "No route came back. Try again in a moment." });
    }
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="heading-sm">{place.name}</p>
          <p className="mt-1 small text-muted">
            {categories[place.category].one}
            {place.kind && `, mapped as ${place.kind}`}
          </p>
        </div>
        <button type="button" onClick={() => setMapUi({ selected: null })} className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/8">
          <Icon name="close" />
          <span className="sr-only">Close</span>
        </button>
      </div>
      <p className="mt-3 small">
        {metres(place.distance)} from your shop in a straight line{place.address ? `. ${place.address}` : ""}
        {!place.sure && ". Not confirmed: the listing may be out of date"}
      </p>
      <div role="status">
        {route && route !== "asking" && (
          <p className="mt-2 small">{"error" in route ? route.error : `${metres(route.metres)} by road, about ${route.minutes} ${route.minutes === 1 ? "minute" : "minutes"} by car`}</p>
        )}
      </div>
      <div className="mt-4 flex gap-2">
        <Button size="sm" onClick={onExplore} className="flex-1 px-3">
          <Icon name="walk" className="size-4.5" />
          Go there in 3D
        </Button>
        <Button size="sm" tone="outline" onClick={() => void show()} disabled={route === "asking"} className="flex-1 px-3">
          <Icon name="route" className="size-4.5" />
          {route === "asking" ? "Looking" : "Road there"}
        </Button>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 small">
        <a href={streetView(place)} target="_blank" rel="noreferrer" className="py-1 text-link">
          Real photo in Street View
        </a>
        <a href={onGoogleMaps(place)} target="_blank" rel="noreferrer" className="py-1 text-link">
          Google Maps
        </a>
      </p>
    </Card>
  );
}

function PlaceSearch() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"idle" | "asking" | { found: Address[] } | { error: string }>("idle");
  const asked = useRef<AbortController | null>(null);
  const open = typeof state === "object";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (query.trim().length < 3) return setState({ error: "Type at least 3 letters of the place." });
    asked.current?.abort();
    const stop = (asked.current = new AbortController());
    setState("asking");
    try {
      const found = await findByName(query.trim(), AbortSignal.any([stop.signal, AbortSignal.timeout(12_000)]));
      if (!stop.signal.aborted) setState({ found });
    } catch {
      if (!stop.signal.aborted) setState({ error: "The place search did not answer. Try again." });
    }
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      onKeyDown={(e) => e.key === "Escape" && setState("idle")}
      className="relative min-w-0 flex-1 sm:max-w-xs"
    >
      <div className="flex h-11 items-center rounded-full bg-paper pl-4 shadow-[0_2px_10px_rgb(7_42_46/0.18)] focus-within:outline-2 focus-within:outline-ink">
        <input
          type="search"
          enterKeyHint="search"
          aria-label="Find another place"
          placeholder="Find another place"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setState("idle");
          }}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        <button type="submit" disabled={state === "asking"} className="grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-40">
          <Icon name="search" />
          <span className="sr-only">Search</span>
        </button>
      </div>
      <div role="status" className="absolute inset-x-0 top-full z-10 mt-2 empty:hidden">
        {state === "asking" && <p className="bg-paper px-4 py-3 small">Looking it up</p>}
        {open && "error" in state && <p className="bg-paper px-4 py-3 small">{state.error}</p>}
        {open && "found" in state && !state.found.length && <p className="bg-paper px-4 py-3 small">Nothing found. Try a nearby landmark or a fuller name.</p>}
        {open && "found" in state && state.found.length > 0 && (
          <ul className="max-h-72 overflow-y-auto bg-paper shadow-[0_4px_24px_rgb(7_42_46/0.22)]">
            {state.found.map((place) => (
              <li key={`${place.lat}/${place.lon}`} className="border-b border-line last:border-0">
                <button
                  type="button"
                  className="block w-full px-4 py-3 text-left hover:bg-ground focus-visible:-outline-offset-3"
                  onClick={() => {
                    setMapUi({ candidate: place, selected: null });
                    setState("idle");
                  }}
                >
                  <span className="block font-medium">{place.label}</span>
                  <span className="block tiny text-muted">{place.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}
