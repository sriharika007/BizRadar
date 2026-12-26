import { probe } from "./gpu-probe";

/**
 * How much 3D detail a device gets. Every tier has the same look. They differ in
 * how finely it is drawn, and the governor lowers the resolution further while
 * running if a device still struggles.
 */
export interface Quality {
  /** Largest device pixel ratio to draw at. */
  dpr: number;
  /** Live soft shadows. Without them, a painted shadow still grounds the shop. */
  shadows: boolean;
  /** Buildings and trees in the street, 1 is all of them. */
  crowd: number;
}

const tiers = {
  high: { dpr: 1.75, shadows: true, crowd: 1 },
  medium: { dpr: 1.5, shadows: true, crowd: 0.8 },
  low: { dpr: 1.15, shadows: false, crowd: 0.6 },
} satisfies Record<string, Quality>;

const OLD_GPU = /Adreno \(TM\) [2-5]\d\d|Mali-(4|T|G3|G5[12])|PowerVR|Vivante|VideoCore|Tegra/i;
const MODEST_GPU = /Intel.*\b(HD|UHD)\b|Mali|Adreno/i;

type Hints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };

/** undefined until asked. null means the device cannot, or should not, run WebGL. */
let gpu: string | null | undefined;
const listeners = new Set<() => void>();

/** A free guess at first, and the real answer once `inspectDevice` has run. */
export function canRender3D() {
  if (gpu !== undefined) return gpu !== null;
  const { connection, deviceMemory = 8 } = navigator as Hints;
  // On a 2G or 3G line the 3D would arrive late and starve the text.
  return !connection?.saveData && !/[23]g/.test(connection?.effectiveType ?? "") && deviceMemory >= 1 && "WebGL2RenderingContext" in window;
}

/** What the graphics chip calls itself. Empty until `inspectDevice` has run. */
export const gpuName = () => gpu ?? "";

export function onDevice(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** Uses the still pictures for the rest of the visit, because the 3D did not arrive in time. */
export function giveUp3D() {
  gpu = null;
  listeners.forEach((notify) => notify());
}

function askWorker() {
  return new Promise<string | null>((resolve) => {
    if (!("OffscreenCanvas" in window)) return resolve(null);
    const worker = new Worker(new URL("./gpu-probe.worker.ts", import.meta.url), { type: "module" });
    const finish = (name: string | null) => {
      clearTimeout(limit);
      worker.terminate();
      resolve(name);
    };
    const limit = setTimeout(finish, 2500, null);
    worker.onmessage = (e: MessageEvent<string | null>) => finish(e.data);
    worker.onerror = () => finish(null);
  });
}

let asked: Promise<void> | undefined;

/** Finds out what the device can do without holding up the page. */
export function inspectDevice() {
  asked ??= (async () => {
    let name: string | null = null;
    if (canRender3D()) {
      try {
        name = (await askWorker()) ?? probe(document.createElement("canvas"));
      } catch {
        name = null;
      }
    }
    if (gpu !== undefined) return;
    gpu = name;
    listeners.forEach((notify) => notify());
  })();
  return asked;
}

export function getQuality(): Quality {
  if (!gpu) return tiers.low;
  const { deviceMemory = 8, hardwareConcurrency = 8 } = navigator as Hints;
  // Safari reports few cores and no memory figure, even on fast devices.
  const apple = /Apple/i.test(gpu);
  const touch = matchMedia("(max-width: 820px), (pointer: coarse)").matches;
  if (OLD_GPU.test(gpu) || deviceMemory <= 2) return tiers.low;
  if (touch) return !apple && (deviceMemory <= 3 || hardwareConcurrency <= 4) ? tiers.low : tiers.medium;
  return MODEST_GPU.test(gpu) || hardwareConcurrency <= 4 || deviceMemory <= 4 ? tiers.medium : tiers.high;
}
