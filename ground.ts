import type { Point } from "../geo";

/** Metres east (x) and south (z) of a fixed spot, on the same flat sheet that the map tiles use. */
const EARTH = 40_075_016.686;

const across = (lon: number) => (lon + 180) / 360;
const down = (lat: number) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;

export class Ground {
  /** Where the spot is on the sheet, from 0 to 1. */
  readonly ox: number;
  readonly oy: number;
  /** One metre on the sheet. */
  readonly metre: number;

  constructor({ lat, lon }: Point) {
    this.ox = across(lon);
    this.oy = down(lat);
    this.metre = 1 / (EARTH * Math.cos((lat * Math.PI) / 180));
  }
  x = (lon: number) => (across(lon) - this.ox) / this.metre;
  z = (lat: number) => (down(lat) - this.oy) / this.metre;
  point(x: number, z: number): Point {
    const sheet = 1 - 2 * (this.oy + z * this.metre);
    return { lat: (Math.atan(Math.sinh(Math.PI * sheet)) * 180) / Math.PI, lon: (this.ox + x * this.metre) * 360 - 180 };
  }
}
