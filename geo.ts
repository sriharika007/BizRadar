export interface Point {
  lat: number;
  lon: number;
}
const rad = Math.PI / 180;

/** Metres between two spots that are not far apart. */
export function metresBetween(a: Point, b: Point) {
  const y = (b.lat - a.lat) * 111_195;
  return Math.hypot(y, (b.lon - a.lon) * 111_195 * Math.cos(((a.lat + b.lat) / 2) * rad));
}

/** Compass direction from one point to another, in degrees. */
export function bearing(from: Point, to: Point) {
  const dLon = (to.lon - from.lon) * rad;
  const y = Math.sin(dLon) * Math.cos(to.lat * rad);
  const x = Math.cos(from.lat * rad) * Math.sin(to.lat * rad) - Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export interface Address extends Point {
  label: string;
  detail: string;
}

/** Looks a place up by name. Only when asked, as the free service requires, never while typing. */
export async function findByName(query: string, signal: AbortSignal): Promise<Address[]> {
  const params = new URLSearchParams({ format: "jsonv2", limit: "5", countrycodes: "in", q: query });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { signal });
  if (!response.ok) throw new Error("The place search did not answer. Try again.");
  const list = (await response.json()) as { lat: string; lon: string; name: string; display_name: string }[];
  return list.map((p) => {
    const [first = "", ...rest] = p.display_name.split(", ");
    return { lat: Number(p.lat), lon: Number(p.lon), label: p.name || first, detail: rest.slice(0, 3).join(", ") };
  });
}

export interface Route {
  line: GeoJSON.LineString;
  metres: number;
  minutes: number;
}

export async function findRoute(from: Point, to: Point, signal: AbortSignal): Promise<Route> {
  const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`, { signal });
  if (!response.ok) throw new Error("No route found. Try another place.");
  const { routes } = (await response.json()) as { routes?: { geometry: GeoJSON.LineString; distance: number; duration: number }[] };
  if (!routes?.[0]) throw new Error("No route found. Try another place.");
  return { line: routes[0].geometry, metres: routes[0].distance, minutes: Math.max(1, Math.round(routes[0].duration / 60)) };
}
