import type { Walker } from "./walker";

const keys: Record<string, "left" | "right" | "ahead" | "back" | "up" | "down" | "fast"> = {
  KeyW: "ahead", ArrowUp: "ahead", KeyS: "back", ArrowDown: "back", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  ShiftLeft: "fast", ShiftRight: "fast", Space: "up", KeyC: "down",
};
const NEAREST = 2.6;
const FARTHEST = 13;

/** Keys, mouse, touch and gamepad, all ending in the same few numbers. */
export class Controls {
  /** From the thumb stick and the buttons on the screen. */
  private readonly stick = { x: 0, y: 0, lift: 0 };
  onKey: ((code: string) => void) | null = null;
  /** A short tap on the picture, in pixels from its corner. True when there was something to read there. */
  onTap: ((x: number, y: number) => boolean) | null = null;
  /** The mouse took hold of the view, or let go of it. */
  onHold: ((on: boolean) => void) | null = null;
  /** When the mouse last let go. The Escape key that did it should do nothing else. */
  freedAt = -Infinity;
  private paused = false;
  private readonly held = new Set<string>();
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private spread = 0;
  private tap = { x: 0, y: 0, at: 0 };
  private readonly glide = { x: 0, y: 0 };
  private readonly off = new AbortController();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly walker: Walker,
  ) {
    const { signal } = this.off;
    addEventListener("keydown", (e) => this.press(e), { signal });
    addEventListener("keyup", (e) => this.held.delete(keys[e.code] ?? ""), { signal });
    addEventListener("blur", () => this.held.clear(), { signal });
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => this.down(e), { signal });
    canvas.addEventListener("pointermove", (e) => this.move(e), { signal });
    canvas.addEventListener("pointerup", (e) => this.up(e), { signal });
    canvas.addEventListener("pointercancel", (e) => this.pointers.delete(e.pointerId), { signal });
    canvas.addEventListener("wheel", (e) => this.wheel(e), { signal, passive: false });
    document.addEventListener("mousemove", (e) => this.steer(e), { signal });
    document.addEventListener(
      "pointerlockchange",
      () => {
        walker.steady = this.holding;
        if (!this.holding) this.freedAt = performance.now();
        this.onHold?.(this.holding);
      },
      { signal },
    );
    canvas.style.cursor = "grab";
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  }

  /** Where the thumb holds the stick, each way from -1 to 1. */
  push(x: number, y: number) {
    this.stick.x = x;
    this.stick.y = y;
  }

  lift(way: number) {
    this.stick.lift = way;
  }

  /** While a card or a menu has the keyboard. */
  pause(on: boolean) {
    this.paused = on;
    if (!on) return;
    this.held.clear();
    this.hold(false);
  }

  get holding() {
    return document.pointerLockElement === this.canvas;
  }

  /** Lets every movement of the mouse turn the view, without a button pressed. Needs a click or a key to begin. */
  hold(on: boolean) {
    if (on === this.holding) return;
    if (!on) return document.exitPointerLock();
    // Browsers refuse it for a second after Escape. Dragging still works then.
    void Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {});
  }

  private steer(e: MouseEvent) {
    // Some mice report a wild jump when the pointer is caught.
    if (!this.holding || Math.abs(e.movementX) + Math.abs(e.movementY) > 500) return;
    this.walker.look(e.movementX * 0.0024, -e.movementY * 0.0024);
  }

  private press(e: KeyboardEvent) {
    if (this.paused || e.ctrlKey || e.metaKey || e.altKey) return;
    const to = e.target as HTMLElement;
    if (to.closest?.("input, select, textarea, [data-own-keys]")) return;
    const does = keys[e.code];
    // Space on a button presses the button.
    if (does && !(e.code === "Space" && to.closest?.("button, a"))) {
      e.preventDefault();
      this.held.add(does);
      return;
    }
    if (!e.repeat) this.onKey?.(e.code);
  }

  private down(e: PointerEvent) {
    if (this.holding) return;
    this.canvas.style.cursor = "grabbing";
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.canvas.setPointerCapture(e.pointerId);
    this.tap = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    this.glide.x = this.glide.y = 0;
    this.spread = 0;
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  private up(e: PointerEvent) {
    const box = this.canvas.getBoundingClientRect();
    if (this.holding) {
      // What the middle of the picture points at.
      if (e.button === 0 && this.onTap?.(box.width / 2, box.height / 2)) this.hold(false);
      return;
    }
    this.canvas.style.cursor = "grab";
    const only = this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    if (!only || e.button !== 0 || e.timeStamp - this.tap.at > 350 || Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) > 8) return;
    const found = this.onTap?.(e.clientX - box.left, e.clientY - box.top);
    if (!found && e.pointerType === "mouse") this.hold(true);
  }

  private move(e: PointerEvent) {
    const was = this.pointers.get(e.pointerId);
    if (!was) return;
    const [dx, dy] = [e.clientX - was.x, e.clientY - was.y];
    was.x = e.clientX;
    was.y = e.clientY;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const spread = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.spread) this.zoom((this.spread - spread) * 0.025);
      this.spread = spread;
      return;
    }
    // Dragging pulls the view along, as on a map.
    const k = (e.pointerType === "mouse" ? 0.0042 : 0.0062) * Math.min(1.4, 900 / Math.max(500, this.canvas.clientWidth));
    this.walker.look(-dx * k, dy * k);
    this.glide.x = -dx * k;
    this.glide.y = dy * k;
  }

  private wheel(e: WheelEvent) {
    e.preventDefault();
    this.zoom((e.deltaMode ? e.deltaY * 16 : e.deltaY) * 0.006);
  }

  private zoom(by: number) {
    const { walker } = this;
    if (walker.back < 0.6) walker.back = by > 0 ? NEAREST : 0;
    else {
      const next = walker.back + by;
      walker.back = next < NEAREST - 0.5 ? 0 : Math.min(FARTHEST, Math.max(NEAREST, next));
    }
  }

  private pad() {
    const pad = navigator.getGamepads?.().find((p) => p?.mapping === "standard");
    if (!pad) return null;
    const dead = (n = 0) => (Math.abs(n) < 0.14 ? 0 : n);
    const button = (i: number) => pad.buttons[i]?.value ?? 0;
    return { x: dead(pad.axes[0]), y: -dead(pad.axes[1]), lx: dead(pad.axes[2]), ly: dead(pad.axes[3]), lift: button(7) - button(6), fast: button(0) > 0.5 || button(10) > 0.5 };
  }

  update(dt: number) {
    const { held, stick, walker, glide } = this;
    const { input } = walker;
    const on = (k: string) => (held.has(k) ? 1 : 0);
    const pad = this.pad();
    input.x = Math.max(-1, Math.min(1, on("right") - on("left") + stick.x + (pad?.x ?? 0)));
    input.y = Math.max(-1, Math.min(1, on("ahead") - on("back") + stick.y + (pad?.y ?? 0)));
    // The stick runs when it is pushed all the way.
    input.fast = held.has("fast") || (pad?.fast ?? false) || Math.hypot(stick.x, stick.y) > 0.96;
    input.lift = Math.max(-1, Math.min(1, on("up") - on("down") + stick.lift + (pad?.lift ?? 0)));
    if (pad && (pad.lx || pad.ly)) walker.look(pad.lx * dt * 2.4, -pad.ly * dt * 1.6);
    if (!this.pointers.size && Math.abs(glide.x) + Math.abs(glide.y) > 0.0002) {
      const fade = Math.exp(-7 * dt);
      walker.look(glide.x * dt * 60, glide.y * dt * 60);
      glide.x *= fade;
      glide.y *= fade;
    }
    // Space takes off from the ground.
    if (input.lift > 0 && !walker.flying) walker.fly(true);
  }

  dispose() {
    this.off.abort();
    this.hold(false);
  }
}
