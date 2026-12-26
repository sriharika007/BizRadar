import { getQuality, gpuName } from "../quality";

/** What a device gets. Every level shows the same town in the same light. */
export interface Level {
  name: "high" | "medium" | "low";
  /** The most pixels drawn for one point of the screen. */
  dpr: number;
  /** How many looks smooth an edge. */
  smooth: number;
  /** Side of the shadow picture, and how far it reaches in metres. */
  shadow: number;
  reach: number;
  /** Glow and rays of light. */
  effects: boolean;
  /** How far streets are furnished, in metres. */
  near: number;
  far: number;
  /** Trees, people and cars, 1 is all of them. */
  crowd: number;
  /** The photo from above: all of the town, and the streets around the visitor. */
  wide: { zoom: number; side: number };
  close: { zoom: number; side: number };
}

const levels: Record<Level["name"], Level> = {
  high: { name: "high", dpr: 2, smooth: 4, shadow: 3072, reach: 84, effects: true, near: 230, far: 780, crowd: 1, wide: { zoom: 16, side: 10 }, close: { zoom: 18, side: 8 } },
  medium: { name: "medium", dpr: 1.5, smooth: 4, shadow: 2048, reach: 64, effects: true, near: 170, far: 600, crowd: 0.75, wide: { zoom: 16, side: 10 }, close: { zoom: 17, side: 4 } },
  low: { name: "low", dpr: 1, smooth: 0, shadow: 1536, reach: 54, effects: false, near: 110, far: 420, crowd: 0.5, wide: { zoom: 15, side: 6 }, close: { zoom: 17, side: 4 } },
};

/*
 * From this strength on, next to a good laptop from 2023. That one needs 9 ms for
 * a picture on high and 6 ms on low, and a smooth walk leaves 16 ms for each.
 */
const HIGH = 0.7;
const MEDIUM = 0.55;
/** Cards that need no test, for browsers that do not allow one. */
const STRONG = /NVIDIA|GeForce|Quadro|RTX|Radeon (RX|Pro)|Iris|Apple M|Arc\(TM\)|Adreno \(TM\) [78]\d\d/i;

let asked: Promise<number | null> | undefined;

/** Lets the graphics chip show how fast it is. One test per visit. */
export function testStrength() {
  asked ??= new Promise((resolve) => {
    if (!("OffscreenCanvas" in window)) return resolve(null);
    const worker = new Worker(new URL("./strength.worker.ts", import.meta.url), { type: "module" });
    const finish = (strength: number | null) => {
      clearTimeout(limit);
      worker.terminate();
      resolve(strength);
    };
    const limit = setTimeout(finish, 4000, null);
    worker.onmessage = (e: MessageEvent<number | null>) => finish(e.data);
    worker.onerror = () => finish(null);
  });
  return asked;
}

/** A visit that could not keep up starts the next one lower. */
let worst: Level["name"] | null = null;
export function tooMuch(level: Level) {
  worst = level.name === "high" ? "medium" : "low";
}

export async function levelFor(wanted?: Level["name"]): Promise<Level> {
  if (wanted) return levels[wanted];
  const strength = await testStrength();
  // Safari tells neither the memory nor the number of cores as they are.
  const { deviceMemory = 8, hardwareConcurrency = 8 } = navigator as Navigator & { deviceMemory?: number };
  const apple = /Apple/i.test(gpuName());
  const chip = strength === null ? (STRONG.test(gpuName()) ? "high" : getQuality().dpr < 1.5 ? "low" : "medium") : strength >= HIGH ? "high" : strength >= MEDIUM ? "medium" : "low";
  const rest = apple ? "high" : deviceMemory <= 2 || hardwareConcurrency <= 2 ? "low" : deviceMemory <= 4 || hardwareConcurrency <= 4 ? "medium" : "high";
  const order: Level["name"][] = ["low", "medium", "high"];
  const name = order[Math.min(...[chip, rest, worst ?? "high"].map((n) => order.indexOf(n as Level["name"])))]!;
  const level = levels[name];
  // Browsers on phones close a page that fills the memory. The photo from above is the largest thing in it.
  const touch = matchMedia("(max-width: 820px), (pointer: coarse)").matches;
  return touch && name === "high" ? { ...level, wide: levels.medium.wide, close: levels.medium.close } : level;
}
