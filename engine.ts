import maplibregl, { type GeoJSONSource, type ImageSource, type LngLatBoundsLike, type Map as MapLibre } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { bearing } from "../geo";
import { categories, type Place } from "../places";
import type { Point } from "../geo";
import { drawBeam, maybePin, shopPin } from "./pins";
import { makeScene } from "./scene";
import { ABOVE_GROUND, FIRST_LABEL, getStyle } from "./style";
import type { RawTown } from "./town";

export type Base = "street" | "satellite";
export interface Spot extends Point {
  radius: number;
}

interface Events {
  onReady: () => void;
  onFail: () => void;
  onPick: (key: string | null) => void;
  /** An empty part of the map was tapped. `near` is false when zoomed too far out to place a shop. */
  onSpot: (at: Point, near: boolean) => void;
  /** The view started or stopped turning by itself. */
  onTurning: (on: boolean) => void;
}

/** South-west and north-east corners. */
const regions = {
  india: [68.1, 6.5, 97.4, 35.7],
  telangana: [77.2, 15.8, 81.8, 19.95],
} satisfies Record<string, LngLatBoundsLike>;
export type Region = "world" | keyof typeof regions | "circle" | "street";

/** Below the pin when it lies flat on its spot, in lines of text. */
const UNDER_PIN: [number, number] = [0, 1.45];
const TURN = 1500;
const HEADING = -24;
const none = { type: "FeatureCollection" as const, features: [] };

const shift = ({ lat, lon }: Point, metres: number, degrees: number): [number, number] => {
  const angle = (degrees * Math.PI) / 180;
  return [lon + (metres * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180)), lat + (metres * Math.cos(angle)) / 110_574];
};
const circle = (spot: Spot) => ({
  type: "Feature" as const,
  properties: {},
  geometry: { type: "Polygon" as const, coordinates: [Array.from({ length: 97 }, (_, i) => shift(spot, spot.radius, (i % 96) * 3.75))] },
});

/** The zoom at which the search circle fills a picture of this size. */
const fitting = (spot: Spot, wide: number, high: number) => Math.log2((78_271.517 * Math.cos((spot.lat * Math.PI) / 180) * Math.max(120, Math.min(wide, high * 1.45)) * 0.88) / (2 * spot.radius));

/** The live map, without any React in it. */
export async function createMap(container: HTMLElement, events: Events, options: { start: Spot; still: boolean; touch: boolean; sharp: boolean; signal: AbortSignal }) {
  const style = await getStyle(options.signal);
  if (options.signal.aborted) throw new DOMException("Closed", "AbortError");
  const map: MapLibre = new maplibregl.Map({
    container,
    style,
    // Close to where it will settle, so that no streets are fetched only to be flown past.
    center: [options.start.lon, options.start.lat],
    zoom: fitting(options.start, container.clientWidth, container.clientHeight) - 0.7,
    maxPitch: 80,
    maxZoom: 20,
    attributionControl: { compact: true, customAttribution: "Buildings © Overture Maps" },
    canvasContextAttributes: { antialias: options.sharp, powerPreference: "high-performance" },
    pixelRatio: Math.min(devicePixelRatio, options.sharp ? 1.75 : 1.5),
    fadeDuration: options.still ? 0 : 200,
  });
  map.touchZoomRotate.enable();

  let spot: Spot | null = null;
  let places: Place[] = [];
  let base: Base = "street";
  /** Leaned over, so that buildings have height. Flat is easier to read, so the map starts flat. */
  let deep = false;
  const lean = (pitch: number) => (deep ? pitch : 0);
  let loaded = false;
  let inset = { left: 0, bottom: 0 };
  const scene = makeScene(map, options);
  const own = new maplibregl.Marker({ element: shopPin(), anchor: "bottom" });
  const maybe = new maplibregl.Marker({ element: maybePin(), anchor: "bottom" });

  /* One clock for everything that moves by itself. It stops when nothing does. */
  let frame = 0;
  let last = 0;
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame = 0;
    const busy = [turnBeam(now), turnView(dt)].some(Boolean);
    if (busy) frame = requestAnimationFrame(tick);
  }

  /* The sweep. While searching it turns without end. Then it makes one last turn and uncovers the places as it passes them. */
  let sweeping: "no" | "searching" | "last" = "no";
  let turnedFrom = 0;
  const angles = new Map<string, number>();
  const shown = new Map<string, number>();

  function uncover(degrees: number) {
    for (const [key, angle] of angles) {
      const clear = Math.max(0, Math.min(1, (degrees - angle) / 20));
      if (clear === shown.get(key)) continue;
      shown.set(key, clear);
      map.setFeatureState({ source: "places", id: key }, { clear });
    }
  }
  function beamTo(degrees: number, on: number) {
    if (!spot || !map.getLayer("beam")) return;
    const far = spot.radius * Math.SQRT2;
    const at = [-45, 45, 135, 225].map((corner) => shift(spot!, far, degrees + corner)) as [[number, number], [number, number], [number, number], [number, number]];
    map.getSource<ImageSource>("beam")?.setCoordinates(at);
    map.setPaintProperty("beam", "raster-opacity", on);
  }
  function turnBeam(now: number) {
    if (sweeping === "no") return false;
    const degrees = ((now - turnedFrom) / TURN) * 360;
    const over = sweeping === "last" && degrees > 382;
    beamTo(degrees, over ? 0 : 1);
    // Pins and buildings light up only on the last turn, when there is something to show.
    scene.setSweep(sweeping === "last" ? (over ? 1000 : degrees) : degrees % 360, over ? 0 : 1);
    if (sweeping === "last") uncover(degrees);
    if (over) {
      sweeping = "no";
      settle();
    }
    return !over;
  }
  function sweep(to: "searching" | "last") {
    if (options.still) {
      sweeping = "no";
      if (to === "last") {
        scene.setSweep(1000, 0);
        uncover(1000);
        settle();
      }
      return;
    }
    if (sweeping === "no" || to === "last") turnedFrom = performance.now();
    sweeping = to;
    wake();
  }

  /* The camera. It moves by itself only until someone takes over. */
  let arriving = false;
  let turning = false;
  const padding = () => ({ top: 0, right: 0, ...inset });

  function setTurning(on: boolean) {
    if (on === turning) return;
    turning = on;
    events.onTurning(on);
    if (on) wake();
  }
  function turnView(dt: number) {
    if (!turning) return false;
    if (!map.isMoving() || !map.isEasing()) map.jumpTo({ bearing: map.getBearing() + dt * 5 });
    return true;
  }
  function circleView(duration = 1600) {
    if (!spot) return;
    const zoom = fitting(spot, container.clientWidth - inset.left, container.clientHeight - inset.bottom);
    const camera = { center: [spot.lon, spot.lat] as [number, number], zoom, pitch: lean(50), bearing: lean(HEADING), padding: padding() };
    if (options.still || !duration) map.jumpTo(camera);
    else map.flyTo({ ...camera, duration, curve: 1.5 });
  }
  function streetView(at: Point | null = spot, duration = 2600) {
    if (!at) return;
    const camera = { center: [at.lon, at.lat] as [number, number], zoom: container.clientWidth < 700 ? 16.4 : 16.8, pitch: lean(64), bearing: map.getBearing(), padding: padding() };
    if (options.still || !duration) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration });
  }
  /** After arriving somewhere new with depth: go down to the street and look around slowly. */
  function settle() {
    if (!arriving) return;
    arriving = false;
    if (!deep) return;
    streetView();
    if (!options.still) setTurning(true);
  }
  // Any touch of the map hands the camera over.
  const takeOver = () => {
    arriving = false;
    setTurning(false);
  };
  for (const kind of ["mousedown", "touchstart", "wheel"] as const) map.getCanvas().addEventListener(kind, takeOver, { passive: true });

  /** Metres east and south. */
  const offset = (from: Point, to: Point): [number, number] => [(to.lon - from.lon) * 111_320 * Math.cos((from.lat * Math.PI) / 180), (from.lat - to.lat) * 110_574];

  function drawPlaces() {
    if (!loaded) return;
    map.removeFeatureState({ source: "places" });
    angles.clear();
    shown.clear();
    if (spot) for (const p of places) angles.set(p.key, bearing(spot, p));
    map.getSource<GeoJSONSource>("places")?.setData({
      type: "FeatureCollection",
      features: places.map((p) => ({
        type: "Feature",
        properties: { key: p.key, role: categories[p.category].role, name: p.name, order: { rival: 0, demand: 1, other: 2 }[categories[p.category].role] },
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
      })),
    });
    scene.setPlaces(places);
  }

  /* The buildings. */
  let asking: AbortController | null = null;
  function showFlatBuildings(on: boolean) {
    map.setLayoutProperty("building-3d", "visibility", on ? "visible" : "none");
    map.setLayoutProperty("building", "visibility", on && base === "street" ? "visible" : "none");
  }
  async function raise(at: Spot) {
    if (scene.covers(at)) return;
    asking?.abort();
    const mine = (asking = new AbortController());
    try {
      const reply = await fetch(`/town?lat=${at.lat.toFixed(4)}&lon=${at.lon.toFixed(4)}`, { signal: mine.signal });
      if (!reply.ok) throw new Error("No buildings");
      const town = (await reply.json()) as RawTown;
      if (mine.signal.aborted) return;
      scene.setTown(town);
      showFlatBuildings(false);
    } catch {
      if (mine.signal.aborted) return;
      // The map still has the few buildings that are on OpenStreetMap.
      scene.setTown(null);
      showFlatBuildings(true);
    }
  }

  function build() {
    map.addSource("ring", { type: "geojson", data: none });
    map.addSource("route", { type: "geojson", data: none });
    map.addSource("places", { type: "geojson", data: none, promoteId: "key" });
    const beam = drawBeam();
    if (beam) {
      map.addSource("beam", { type: "image", url: beam, coordinates: [[0, 0.01], [0.01, 0.01], [0.01, 0], [0, 0]] });
      map.addLayer({ id: "beam", type: "raster", source: "beam", paint: { "raster-opacity": 0, "raster-fade-duration": 0, "raster-opacity-transition": { duration: 250 } } }, ABOVE_GROUND);
    }
    map.addLayer({ id: "ring-line", type: "line", source: "ring", paint: { "line-color": "#f6ae2d", "line-width": 2.5 } }, ABOVE_GROUND);
    map.addLayer({ id: "route-edge", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fbfcfa", "line-width": 11 } }, ABOVE_GROUND);
    map.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#0b3b40", "line-width": 6 } }, ABOVE_GROUND);
    map.addLayer(scene.layer, FIRST_LABEL);
    map.addLayer({
      id: "places",
      type: "symbol",
      source: "places",
      layout: {
        "symbol-sort-key": ["get", "order"],
        "text-field": ["step", ["zoom"], "", 14.4, ["case", ["==", ["get", "role"], "other"], "", ["get", "name"]], 17.2, ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 13,
        "text-anchor": "top",
        "text-offset": UNDER_PIN,
        "text-max-width": 9,
      },
      paint: {
        "text-opacity": ["coalesce", ["feature-state", "clear"], 0],
        "text-color": "#072a2e",
        "text-halo-color": "#fbfcfa",
        "text-halo-width": 1.8,
      },
    });
    showFlatBuildings(true);
  }

  map.on("load", () => {
    build();
    loaded = true;
    // On a small screen the credits wait behind their button, as the map would have it after the first touch.
    if (container.clientWidth < 700 || container.clientHeight < 480) {
      const credits = container.querySelector(".maplibregl-ctrl-attrib");
      credits?.classList.remove("maplibregl-compact-show");
      credits?.removeAttribute("open");
    }
    events.onReady();
  });
  // The first tiles never came. Later tile errors fix themselves as the map moves.
  const limit = setTimeout(() => !loaded && events.onFail(), 20_000);

  // A finger is wider than a pointer.
  const reach = options.touch ? 10 : 2;
  map.on("click", (e) => {
    if (!loaded) return;
    const hit = scene.hit(e.point.x, e.point.y, reach);
    if (hit) return events.onPick(hit.key);
    const { lat, lng } = e.lngLat.wrap();
    events.onSpot({ lat, lon: lng }, map.getZoom() >= 13);
  });
  map.on("mousemove", (e) => {
    if (loaded && !map.isMoving()) map.getCanvas().style.cursor = scene.hit(e.point.x, e.point.y, reach) ? "pointer" : "";
  });

  return {
    /** Moves the search to another spot. */
    setSpot(next: Spot) {
      const first = spot === null;
      if (!first && spot!.lat === next.lat && spot!.lon === next.lon && spot!.radius === next.radius) return;
      const moved = first ? Infinity : Math.hypot(...offset(spot!, next));
      const widened = !first && spot!.radius !== next.radius;
      spot = next;
      own.setLngLat([next.lon, next.lat]).addTo(map);
      map.getSource<GeoJSONSource>("ring")?.setData(circle(next));
      scene.setSpot(next);
      void raise(next);
      setTurning(false);
      // A short step along the street needs no new flight.
      arriving = moved > 600;
      if (moved > 600 || widened) circleView(first ? 900 : 1900);
    },
    search: () => {
      places = [];
      drawPlaces();
      sweep("searching");
    },
    show(found: Place[]) {
      places = found;
      drawPlaces();
      sweep("last");
    },
    /** Stops looking and leaves the map empty. */
    rest() {
      sweeping = "no";
      beamTo(0, 0);
      scene.setSweep(0, 0);
      places = [];
      drawPlaces();
    },
    pick(key: string | null, go: boolean) {
      scene.pick(key);
      const place = key && places.find((p) => p.key === key);
      if (!place || !go) return;
      takeOver();
      map.easeTo({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), 16.6), pitch: deep ? Math.max(map.getPitch(), 58) : 0, padding: padding(), duration: options.still ? 0 : 1300 });
    },
    setCandidate(at: Point | null, go = false) {
      if (!at) return void maybe.remove();
      maybe.setLngLat([at.lon, at.lat]).addTo(map);
      if (!go) return;
      takeOver();
      map.flyTo({ center: [at.lon, at.lat], zoom: 16, pitch: lean(58), padding: padding(), duration: options.still ? 0 : 2600 });
    },
    setBase(next: Base) {
      base = next;
      const photo = base === "satellite";
      map.setLayoutProperty("satellite", "visibility", photo ? "visible" : "none");
      map.setPaintProperty("ring-line", "line-color", photo ? "#f6ae2d" : "#d98a00");
      scene.setBase(photo);
      showFlatBuildings(!scene.hasTown());
    },
    /** Straight down, or into the view with depth. */
    setTilt(on: boolean) {
      takeOver();
      deep = on;
      map.setLayoutProperty("places", "text-offset", on ? [0, 0.3] : UNDER_PIN);
      map.easeTo({ pitch: on ? 62 : 0, bearing: on ? HEADING : 0, duration: options.still ? 0 : 800 });
    },
    turn: (on: boolean) => {
      arriving = false;
      setTurning(on);
    },
    route(line: GeoJSON.LineString | null) {
      map.getSource<GeoJSONSource>("route")?.setData(line ? { type: "Feature", properties: {}, geometry: line } : none);
      if (!line) return;
      takeOver();
      const bounds = line.coordinates.reduce((b, at) => b.extend(at as [number, number]), new maplibregl.LngLatBounds());
      map.fitBounds(bounds, { padding: { top: 110, right: 90, bottom: 210, left: 90 }, maxZoom: 17.2, pitch: lean(52), duration: options.still ? 0 : 1200 });
    },
    goTo(where: Region) {
      takeOver();
      const duration = options.still ? 0 : 2800;
      if (where === "circle") return circleView(2200);
      if (where === "street") return streetView();
      if (where === "world") return void map.flyTo({ center: [78.5, 19], zoom: 1.5, pitch: 0, bearing: 0, padding: padding(), duration });
      map.fitBounds(regions[where], { padding: 30, pitch: 0, bearing: 0, duration });
    },
    zoom(by: 1 | -1) {
      takeOver();
      map.easeTo({ zoom: map.getZoom() + by, duration: options.still ? 0 : 300 });
    },
    /** Falls towards the shop, just before the walk begins. */
    dive(duration: number) {
      if (!spot) return;
      takeOver();
      map.easeTo({ center: [spot.lon, spot.lat], zoom: 18.6, pitch: 30, padding: { left: 0, bottom: 0, top: 0, right: 0 }, duration: options.still ? 0 : duration });
    },
    /** Room taken by the panel, so the middle of the picture is the middle of what can be seen. */
    setInset(next: { left: number; bottom: number }) {
      inset = next;
      container.style.setProperty("--covered", `${next.bottom}px`);
      map.setPadding(padding());
    },
    resize: () => map.resize(),
    destroy() {
      clearTimeout(limit);
      cancelAnimationFrame(frame);
      asking?.abort();
      map.remove();
    },
  };
}

export type Engine = Awaited<ReturnType<typeof createMap>>;
