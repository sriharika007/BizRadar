/** Times the graphics chip away from the page, so that nothing on it stops. */
import { measure, SIDE } from "./strength";

let strength: number | null = null;
try {
  strength = measure(new OffscreenCanvas(SIDE, SIDE));
} catch {
  // No WebGL in workers here.
}
postMessage(strength);
