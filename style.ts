import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import { PHOTO } from "./photo";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

/** Street furniture in quiet greens and greys, so the only strong colours on the map are the ones that mean something. */
const paints: [RegExp, Record<string, unknown>][] = [
  [/^background$/, { "background-color": "#eef1eb" }],
  [/^natural_earth$/, { "raster-saturation": -0.55, "raster-opacity": 0.35 }],
  [/^park$/, { "fill-color": "#cfe0c9", "fill-outline-color": "#cfe0c9" }],
  [/^park_outline$/, { "line-color": "#b9d0b3" }],
  [/^landuse_residential$/, { "fill-color": "#e7ece4" }],
  [/^landcover_wood$/, { "fill-color": "#c5d9c0" }],
  [/^landcover_grass$/, { "fill-color": "#d3e2cc" }],
  [/^landcover_sand$/, { "fill-color": "#ece7d6" }],
  [/^landuse_(pitch|track|cemetery)$/, { "fill-color": "#d5e2cf" }],
  [/^landuse_hospital$/, { "fill-color": "#ece4e4" }],
  [/^landuse_school$/, { "fill-color": "#dfe7ea" }],
  [/^water$/, { "fill-color": "#a5c9d2" }],
  [/^waterway_(tunnel|river|other)$/, { "line-color": "#a5c9d2" }],
  [/^aeroway_fill$/, { "fill-color": "#dfe5df" }],
  [/^aeroway_/, { "line-color": "#d3dbd4" }],
  [/rail/, { "line-color": "#a9b7b0" }],
  [/motorway.*casing$/, { "line-color": "#7f988f" }],
  [/(trunk|primary).*casing$/, { "line-color": "#9db0a7" }],
  [/casing$/, { "line-color": "#c7d2ca" }],
  [/^(road|bridge|tunnel)_motorway/, { "line-color": "#d5e2da" }],
  [/path_pedestrian$/, { "line-color": "#c3cec6" }],
  [/^(road|bridge|tunnel)_/, { "line-color": "#ffffff" }],
  [/^building$/, { "fill-color": "#dce4dc", "fill-outline-color": "#c6d1c9" }],
  [/^building-3d$/, { "fill-extrusion-color": "#e2e8e0", "fill-extrusion-opacity": 0.88 }],
  [/^boundary_/, { "line-color": "#5d7f7f" }],
  [/^water(way)?_.*label$/, { "text-color": "#2d6675", "text-halo-color": "rgba(238,241,235,0.8)" }],
  [/^(label|highway-name|airport)/, { "text-color": "#24494c", "text-halo-color": "rgba(246,248,244,0.92)", "text-halo-width": 1.4 }],
];

/** Ours go in front of this one: above roads and photos, below borders and names. */
export const ABOVE_GROUND = "boundary_3";
export const FIRST_LABEL = "waterway_line_label";

export async function getStyle(signal: AbortSignal): Promise<StyleSpecification> {
  const response = await fetch(STYLE, { signal });
  if (!response.ok) throw new Error("The map did not load.");
  const style = (await response.json()) as StyleSpecification;
  style.projection = { type: "globe" };
  style.light = { anchor: "viewport", color: "#ffffff", intensity: 0.28, position: [1.3, 210, 35] };
  style.sky = {
    "sky-color": "#8fb9c6",
    "horizon-color": "#e6ece6",
    "fog-color": "#e6ece6",
    "sky-horizon-blend": 0.7,
    "horizon-fog-blend": 0.6,
    "fog-ground-blend": 0.75,
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.9, 7, 0.6, 11, 0],
  };
  style.sources.satellite = {
    type: "raster",
    tiles: [`${PHOTO}/{z}/{y}/{x}`],
    tileSize: 256,
    maxzoom: 19,
    attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
  };
  const layers: LayerSpecification[] = [];
  for (const layer of style.layers) {
    // Other people's symbols would be mistaken for ours.
    if (/^poi_|^road_one_way/.test(layer.id)) continue;
    const kind = layer.type === "symbol" ? "text" : layer.type;
    const paint = paints.find(([match, set]) => match.test(layer.id) && Object.keys(set)[0]!.startsWith(`${kind}-`))?.[1];
    // Some layers are drawn with a pattern. A colour would do nothing there.
    if (paint && !(layer.paint && "fill-pattern" in layer.paint)) layer.paint = { ...layer.paint, ...paint } as never;
    if (layer.id === "building") layers.push({ id: "satellite", type: "raster", source: "satellite", paint: { "raster-fade-duration": 200 } });
    layers.push(layer);
  }
  return { ...style, layers };
}
