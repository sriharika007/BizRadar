/** Smaller than this, and the picture would look broken. */
const LEAST = 0.55;
/** A steady sixty pictures a second leave this many milliseconds, with a little to spare. */
const LATE = 20.5;
/** Slower than this, a device needs more help than fewer pixels. */
const TIRED = 27;
/** A chip that works this many milliseconds on every picture has no time left for anything else. */
const FULL = 16.4;
/** Frames that are looked at together. */
const SOME = 20;

const middleOf = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1]!;

/**
 * Keeps the walk smooth. A device that falls behind draws fewer pixels, at once
 * and as many fewer as it takes. A device with time to spare gets them back. The
 * town itself looks the same all the while.
 */
export class Governor {
  /** The share of the full resolution. */
  scale = 1;
  /** Glow and rays are left out, because fewer pixels were not enough. */
  lean = false;
  private frames: number[] = [];
  private skip = 30;
  /** Milliseconds per frame before the last change, and the scale then. */
  private before: { ms: number; scale: number } | null = null;
  /** Until when the resolution stays as it is. */
  private hold = 0;
  private patience = 20_000;
  /** When the last long wait was. */
  private stalled = -Infinity;
  private growth = 3;
  private calm = 0;
  private readonly timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private asked: WebGLQuery | null = null;
  private counting = false;
  private turn = 0;
  /** What the graphics chip needed lately, where it says so. */
  private busy: number[] = [];

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly apply: () => void,
    private readonly tired: () => void,
  ) {
    this.timer = gl.getExtension("EXT_disjoint_timer_query_webgl2") as typeof this.timer;
  }

  /** Around the drawing of a frame. Asks the graphics chip now and then how long it takes. */
  begin() {
    const { gl, timer, asked } = this;
    if (!timer) return;
    if (asked) {
      if (!gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) return;
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) this.busy = [...this.busy.slice(-8), (gl.getQueryParameter(asked, gl.QUERY_RESULT) as number) / 1e6];
      gl.deleteQuery(asked);
      this.asked = null;
    }
    if (this.turn++ % 12) return;
    this.asked = gl.createQuery();
    if (!this.asked) return;
    gl.beginQuery(timer.TIME_ELAPSED_EXT, this.asked);
    this.counting = true;
  }

  end() {
    if (!this.counting) return;
    this.counting = false;
    this.gl.endQuery(this.timer!.TIME_ELAPSED_EXT);
  }

  /** Told how long each frame took. Changes the size of the picture only before a new one is drawn. */
  told(ms: number, now: number) {
    if (ms > 400) {
      // One long wait is a street being built. Two in a row mean that pictures pile up in front of the chip.
      const again = now - this.stalled < 15_000;
      this.stalled = now;
      this.frames = [];
      this.skip = 5;
      if (again && this.scale > LEAST) this.set(Math.max(LEAST, this.scale * 0.7));
      return;
    }
    if (this.skip-- > 0) return;
    this.frames.push(ms);
    // Someone with four pictures a second should not have to wait for twenty of them.
    if (this.frames.length < SOME && this.frames.reduce((a, b) => a + b, 0) < 700) return;
    // Some browsers go on asking for sixty pictures a second while the chip is far behind. So its own word counts as well.
    const chip = this.busy.length > 2 ? middleOf(this.busy) : 0;
    const typical = Math.max(middleOf(this.frames), chip > FULL ? chip * 1.25 : 0);
    this.frames = [];
    if (this.before && typical > this.before.ms * 0.94 && typical > LATE) {
      // It did not help, so pixels are not what holds this device up. It gets them back.
      const { scale } = this.before;
      this.before = null;
      this.hold = now + this.patience;
      this.patience *= 4;
      this.growth = 0;
      if (typical > TIRED) this.tired();
      return this.set(scale);
    }
    if (typical > LATE) {
      this.calm = 0;
      // The chip is idle most of the time, so fewer pixels would only blur the picture.
      if (now < this.hold || (chip > 0 && chip < 10)) {
        if (typical > TIRED) this.tired();
        return;
      }
      if (this.scale <= LEAST) {
        if (typical > TIRED) {
          this.lean = true;
          this.skip = 8;
          this.tired();
        }
        return;
      }
      this.before = { ms: typical, scale: this.scale };
      this.growth = Math.max(0, this.growth - 1);
      return this.set(Math.max(LEAST, this.scale * Math.min(0.92, Math.max(0.62, Math.sqrt(16 / typical)))));
    }
    this.before = null;
    if (this.scale >= 1 || !this.growth || typical > 17.8) return;
    // Time to spare, for some seconds in a row, and by the chip's own account where it gives one.
    const spare = this.busy.length ? middleOf(this.busy) < 9 : ++this.calm > 14;
    if (!spare) return;
    this.calm = 0;
    this.busy = [];
    this.set(Math.min(1, this.scale * 1.15));
  }

  private set(scale: number) {
    if (Math.abs(scale - this.scale) < 0.01) return;
    this.scale = scale;
    this.busy = [];
    this.skip = 8;
    this.apply();
  }

  dispose() {
    if (this.asked) this.gl.deleteQuery(this.asked);
  }
}
