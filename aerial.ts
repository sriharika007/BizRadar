import * as THREE from "three";
import { PHOTO } from "../map/photo";
import type { Ground } from "../map/ground";

/*
 * The real town from above. A wide photo covers everything, and a sharper one
 * follows the visitor. It colours the ground and the roofs, and shows where
 * the trees stand.
 */
export const aerialPars = /* glsl */ `
uniform sampler2D farMap;
uniform vec4 farBox;
uniform sampler2D nearMap;
uniform vec4 nearBox;
vec3 aerial(vec2 at, float blur) {
  vec2 a = (at - farBox.xy) * farBox.z;
  vec3 seen = texture2D(farMap, a, blur).rgb;
  // Past the edge of the photo the land goes on in its average colour.
  vec2 o = abs(a - 0.5);
  seen = mix(seen, texture2D(farMap, vec2(0.5) + (a - 0.5) * 0.12, 7.0).rgb, smoothstep(0.46, 0.5, max(o.x, o.y)));
  vec2 b = (at - nearBox.xy) * nearBox.z;
  vec2 e = abs(b - 0.5);
  float inside = nearBox.w * (1.0 - smoothstep(0.42, 0.49, max(e.x, e.y)));
  return mix(seen, texture2D(nearMap, b, blur).rgb, inside);
}`;

const blank = (r: number, g: number, b: number) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

interface Sheet {
  zoom: number;
  /** Tiles along one side. */
  side: number;
}

/** One photo on the graphics card, filled in square by square so that no frame has to wait for it. */
class Photo {
  readonly map: THREE.Texture;
  private readonly target: THREE.WebGLRenderTarget;
  readonly box = new THREE.Vector4(-3000, -3000, 1 / 6000, 0);

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly ground: Ground,
    private readonly sheet: Sheet,
    sharpness: number,
  ) {
    const size = sheet.side * 256;
    this.target = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: sharpness, depthBuffer: false });
    this.map = this.target.texture;
  }

  /** True once enough of it is there to be shown. */
  async take(x: number, z: number, signal: AbortSignal, seen?: (picture: ImageBitmap, cx: number, cy: number) => void) {
    const { ground, sheet, renderer, map } = this;
    const { zoom, side } = sheet;
    const all = 2 ** zoom;
    const [tx, ty] = [Math.round((ground.ox + x * ground.metre) * all - side / 2), Math.round((ground.oy + z * ground.metre) * all - side / 2)];
    const got = await Promise.all(
      Array.from({ length: side * side }, async (_, i) => {
        const [cx, cy] = [i % side, Math.floor(i / side)];
        try {
          const reply = await fetch(`${PHOTO}/${zoom}/${ty + cy}/${tx + cx}`, { signal });
          if (!reply.ok) return null;
          return { cx, cy, picture: await createImageBitmap(await reply.blob()) };
        } catch {
          return null;
        }
      }),
    );
    const squares = got.filter((g) => g !== null);
    if (signal.aborted || squares.length < got.length * 0.6) return false;
    const spot = new THREE.Vector2();
    map.generateMipmaps = true;
    renderer.initRenderTarget(this.target);
    for (const [i, { cx, cy, picture }] of squares.entries()) {
      const square = new THREE.Texture(picture);
      square.colorSpace = THREE.SRGBColorSpace;
      // The smaller copies are made once, with the last square.
      map.generateMipmaps = i === squares.length - 1;
      renderer.copyTextureToTexture(square, map, null, spot.set(cx * 256, cy * 256));
      seen?.(picture, cx, cy);
      square.dispose();
      picture.close();
      if (i % 4 === 3) await new Promise((resolve) => requestAnimationFrame(resolve));
      if (signal.aborted) return false;
    }
    this.box.set((tx / all - ground.ox) / ground.metre, (ty / all - ground.oy) / ground.metre, (all * ground.metre) / side, 1);
    return true;
  }

  dispose() {
    this.target.dispose();
  }
}

/** Side of the small copy that trees are looked up in. */
const SMALL = 1536;

export class Aerial {
  readonly uniforms: Record<"farMap" | "nearMap", THREE.IUniform<THREE.Texture>> & Record<"farBox" | "nearBox", THREE.IUniform<THREE.Vector4>>;
  private pixels: Uint8ClampedArray | null = null;
  private centre: { x: number; z: number } | null = null;
  private busy = false;
  private readonly far: Photo;
  /** Two sharp photos take turns: one is shown while the other is filled. */
  private readonly near: Photo[];
  private readonly stop = new AbortController();
  private readonly blank = blank(148, 138, 118);

  constructor(
    renderer: THREE.WebGLRenderer,
    ground: Ground,
    private readonly wide: Sheet,
    close: Sheet | null,
    sharpness: number,
  ) {
    this.far = new Photo(renderer, ground, wide, sharpness);
    this.near = close ? [new Photo(renderer, ground, close, sharpness), new Photo(renderer, ground, close, sharpness)] : [];
    this.uniforms = {
      farMap: { value: this.blank },
      farBox: { value: this.far.box },
      nearMap: { value: this.blank },
      nearBox: { value: new THREE.Vector4(-3000, -3000, 1 / 6000, 0) },
    };
  }

  /** The wide photo. False when it could not be had. */
  async open() {
    const small = document.createElement("canvas");
    small.width = small.height = SMALL;
    const pen = small.getContext("2d", { willReadFrequently: true })!;
    const each = SMALL / this.wide.side;
    if (!(await this.far.take(0, 0, this.stop.signal, (picture, cx, cy) => pen.drawImage(picture, cx * each, cy * each, each + 1, each + 1)))) return false;
    this.uniforms.farMap.value = this.far.map;
    this.pixels = pen.getImageData(0, 0, SMALL, SMALL).data;
    return true;
  }

  /** Keeps the sharp photo under the visitor. */
  follow(x: number, z: number) {
    const next = this.near[0];
    if (!next || this.busy) return;
    if (this.centre && Math.hypot(this.centre.x - x, this.centre.z - z) < 230) return;
    this.busy = true;
    this.centre = { x, z };
    void next.take(x, z, this.stop.signal).then((done) => {
      this.busy = false;
      if (!done) return;
      this.uniforms.nearMap.value = next.map;
      this.uniforms.nearBox.value = next.box;
      this.near.reverse();
    });
  }

  /** How surely plants grow at a spot, from 0 to 1. null when no photo has arrived. */
  greenAt(x: number, z: number) {
    if (!this.pixels) return null;
    const { x: bx, y: bz, z: k } = this.far.box;
    const [px, pz] = [Math.floor((x - bx) * k * SMALL), Math.floor((z - bz) * k * SMALL)];
    if (px < 0 || pz < 0 || px >= SMALL || pz >= SMALL) return 0;
    const i = (pz * SMALL + px) * 4;
    const [r, g, b] = [this.pixels[i]!, this.pixels[i + 1]!, this.pixels[i + 2]!];
    const light = (r + g + b) / 3;
    const green = (g - r) / 14 + (g - b) / 40;
    return Math.max(0, Math.min(1, green)) * Math.max(0, Math.min(1, (135 - light) / 45));
  }

  dispose() {
    this.stop.abort();
    this.blank.dispose();
    this.far.dispose();
    this.near.forEach((n) => n.dispose());
  }
}
