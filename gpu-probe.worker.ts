/** Asks which graphics chip this is, away from the page, because the first answer can take a third of a second. */
import { probe } from "./gpu-probe";

let gpu: string | null = null;
try {
  gpu = probe(new OffscreenCanvas(1, 1));
} catch {
  // No WebGL in workers here. The page will ask for itself.
}
postMessage(gpu);
