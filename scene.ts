import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibre } from "maplibre-gl";
import * as THREE from "three";
import { bearing } from "../geo";
import { categories, categoryIds, type Place } from "../places";
import { marigold } from "../three/parts";
import type { Point } from "../geo";
import { Ground } from "./ground";
import { drawHeads, roleColours } from "./pins";
import { Town, type RawTown } from "./town";

/** Below this zoom the map is still a globe, and a shop would be smaller than a dot. */
const NEAR = 12.8;
const HEAD = 38;
/** Places that change nothing in the score are dots until the map is close enough to read them. */
const minor = (zoom: number) => 0.4 + 0.6 * THREE.MathUtils.smoothstep(zoom, 15.2, 16.2);

const stemVertex = /* glsl */ `
attribute vec3 at;
attribute vec3 hue;
attribute float angle;
uniform vec2 screen;
uniform float tall;
uniform float sweep;
varying vec3 vHue;
void main() {
  float up = clamp((sweep - angle) / 14.0, 0.0, 1.0);
  float low = at.z < 0.5 ? 0.45 : 1.0;
  vec4 foot = projectionMatrix * viewMatrix * vec4(at.x, 0.0, at.y, 1.0);
  vec4 head = projectionMatrix * viewMatrix * vec4(at.x, tall * low * up, at.y, 1.0);
  vec4 end = mix(foot, head, position.y);
  end.x += position.x * 1.6 * step(0.01, up) / screen.x * 2.0 * end.w;
  vHue = hue;
  gl_Position = end;
}`;
const stemFragment = /* glsl */ `
varying vec3 vHue;
void main() { gl_FragColor = vec4(vHue, 1.0); }`;

const headVertex = /* glsl */ `
attribute vec3 at;
attribute float cell;
attribute float angle;
attribute float number;
uniform vec2 screen;
uniform float tall;
uniform float sweep;
uniform float middle;
uniform float picked;
uniform float minor;
varying vec2 vUv;
varying float vPicked;
varying vec2 vCorner;
void main() {
  float t = clamp((sweep - angle) / 20.0, 0.0, 1.0) - 1.0;
  float up = t <= -1.0 ? 0.0 : 1.0 + 2.6 * t * t * t + 1.6 * t * t;
  bool small = at.z < 0.5;
  vPicked = abs(number - picked) < 0.5 ? 1.0 : 0.0;
  vec4 clip = projectionMatrix * viewMatrix * vec4(at.x, tall * (small ? 0.45 : 1.0) * up, at.y, 1.0);
  float px = ${HEAD.toFixed(1)} * (small ? 0.62 * mix(minor, 1.0, vPicked) : 1.0) * clamp(middle / clip.w, 0.72, 1.4) * up * (1.0 + vPicked * 0.55);
  clip.xy += position.xy * px / screen * clip.w;
  // In front of every building, but still behind the pins that are closer.
  clip.z = (-1.0 + (clip.z / clip.w + 1.0) * 0.004 - vPicked * 0.0) * clip.w;
  vUv = vec2((cell + position.x * 0.5 + 0.5) / ${categoryIds.length.toFixed(1)}, 0.5 - position.y * 0.5);
  vCorner = position.xy;
  gl_Position = clip;
}`;
const headFragment = /* glsl */ `
uniform sampler2D sheet;
varying vec2 vUv;
varying vec2 vCorner;
varying float vPicked;
void main() {
  vec4 c = texture2D(sheet, vUv);
  if (c.a < 0.04) discard;
  gl_FragColor = c;
  if (vPicked > 0.5 && c.r > 0.9 && c.g > 0.9 && length(vCorner) > 0.6) gl_FragColor = vec4(0.965, 0.682, 0.176, 1.0) * c.a;
}`;

const wallVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const curtain = (strength: string) => /* glsl */ `
uniform vec3 hue;
uniform float on;
varying vec2 vUv;
void main() { float a = ${strength} * on; gl_FragColor = vec4(hue * a, a); }`;

const glass = (fragmentShader: string, hue: string) =>
  new THREE.ShaderMaterial({
    uniforms: { hue: { value: new THREE.Color().setStyle(hue, THREE.LinearSRGBColorSpace) }, on: { value: 1 } },
    vertexShader: wallVertex,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });

/** The 3D part of the map: the town, the pins, and your shop. Drawn by three.js in the map's own canvas. */
export function makeScene(map: MapLibre, options: { sharp: boolean; still: boolean }) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  camera.matrixAutoUpdate = false;
  scene.add(new THREE.HemisphereLight("#f4f9ff", "#cfdcd8", 2.3));
  const sun = new THREE.DirectionalLight("#fff6ea", 1.7);
  sun.position.set(0.5, 1, 0.5);
  scene.add(sun);

  let renderer: THREE.WebGLRenderer | null = null;
  let town: Town | null = null;
  let ground: Ground | null = null;
  let spot: (Point & { radius: number }) | null = null;
  let satellite = true;
  let places: Place[] = [];
  let sweep = 0;
  let beam = 0;
  let grown = options.still ? 1 : 0;
  let picked = -1;
  let before = 0;

  /* The edge of the circle, as a low curtain of light. */
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true).translate(0, 0.5, 0), glass(curtain("pow(1.0 - vUv.y, 1.6) * 0.6"), marigold));
  edge.renderOrder = 3;
  edge.visible = false;
  scene.add(edge);

  /* Pins. Each is stored once. The graphics card keeps them upright and the same size at any zoom. */
  const sheet = new THREE.CanvasTexture(drawHeads());
  sheet.flipY = false;
  sheet.premultiplyAlpha = true;
  sheet.anisotropy = 4;
  const shared = { screen: { value: new THREE.Vector2(1, 1) }, tall: { value: 40 }, sweep: { value: 0 }, middle: { value: 1 }, picked: { value: -1 }, minor: { value: 1 }, sheet: { value: sheet } };
  const stems = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.ShaderMaterial({ uniforms: shared, vertexShader: stemVertex, fragmentShader: stemFragment, side: THREE.DoubleSide }));
  const heads = new THREE.Mesh(
    new THREE.InstancedBufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: headVertex,
      fragmentShader: headFragment,
      transparent: true,
      depthWrite: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
    }),
  );
  stems.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  heads.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  for (const mesh of [stems, heads]) {
    mesh.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
  }
  stems.renderOrder = 5;
  heads.renderOrder = 6;

  function layPins() {
    const n = places.length;
    stems.visible = heads.visible = n > 0 && ground !== null;
    if (!ground || !spot || !n) return;
    const at = new Float32Array(n * 3);
    const hue = new Float32Array(n * 3);
    const cell = new Float32Array(n);
    const angle = new Float32Array(n);
    const number = new Float32Array(n);
    const colour = new THREE.Color();
    places.forEach((p, i) => {
      const { role } = categories[p.category];
      at.set([ground!.x(p.lon), ground!.z(p.lat), role === "other" ? 0 : 1], i * 3);
      colour.setStyle(roleColours[role], THREE.LinearSRGBColorSpace).toArray(hue, i * 3);
      cell[i] = categoryIds.indexOf(p.category);
      angle[i] = bearing(spot!, p);
      number[i] = i;
    });
    for (const mesh of [stems, heads]) {
      const g = mesh.geometry as THREE.InstancedBufferGeometry;
      g.setAttribute("at", new THREE.InstancedBufferAttribute(at, 3));
      g.setAttribute("angle", new THREE.InstancedBufferAttribute(angle, 1));
      g.instanceCount = n;
    }
    stems.geometry.setAttribute("hue", new THREE.InstancedBufferAttribute(hue, 3));
    heads.geometry.setAttribute("cell", new THREE.InstancedBufferAttribute(cell, 1));
    heads.geometry.setAttribute("number", new THREE.InstancedBufferAttribute(number, 1));
  }

  function mark() {
    if (!town || !spot) return;
    const roles = { rival: 1, demand: 2, other: 0 } as const;
    town.mark([
      ...places.flatMap((p) => {
        const role = roles[categories[p.category].role];
        // A stop is a spot on the road, not a building.
        return role && p.category !== "transport" ? [{ lat: p.lat, lon: p.lon, role }] : [];
      }),
      { ...spot, role: 3 as const },
    ]);
  }

  const full = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const corner = new THREE.Vector4();
  let area = { width: 1, height: 1 };

  function project(x: number, y: number, z: number) {
    corner.set(x, y, z, 1).applyMatrix4(full);
    return { x: ((corner.x / corner.w + 1) / 2) * area.width, y: ((1 - corner.y / corner.w) / 2) * area.height, w: corner.w };
  }

  const layer: CustomLayerInterface = {
    id: "town",
    type: "custom",
    renderingMode: "3d",
    onAdd(_, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true, stencil: true });
      renderer.autoClear = false;
    },
    render(gl, args: CustomRenderMethodInput) {
      const now = performance.now();
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      const zoom = map.getZoom();
      if (!renderer || !ground || !spot || zoom < NEAR) return;

      const { ox, oy, metre } = ground;
      // From metres (east, up, south) to the flat sheet the map is drawn on.
      local.set(metre, 0, 0, ox, 0, 0, metre, oy, 0, metre, 0, 0, 0, 0, 0, 1);
      full.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(local);
      camera.projectionMatrix.copy(full);
      camera.projectionMatrixInverse.copy(full).invert();
      const canvas = map.getCanvas();
      area = { width: canvas.clientWidth, height: canvas.clientHeight };

      const centre = map.getCenter();
      const [cx, cz] = [ground.x(centre.lng), ground.z(centre.lat)];
      const [sx, sz] = [ground.x(spot.lon), ground.z(spot.lat)];
      // Metres that one pixel covers in the middle of the picture.
      const pixel = (78_271.517 * Math.cos((centre.lat * Math.PI) / 180)) / 2 ** zoom;
      // Seen from straight above, a pin sits on its own spot. It rises as the map leans over.
      const tall = Math.max(18, 58 * pixel) * THREE.MathUtils.smoothstep(map.getPitch(), 2, 34);
      shared.screen.value.set(area.width, area.height);
      shared.tall.value = tall;
      shared.sweep.value = sweep;
      shared.picked.value = picked;
      shared.minor.value = minor(zoom);
      shared.middle.value = project(cx, 0, cz).w;

      if (town) {
        if (grown < 1 && zoom > 13) {
          grown = Math.min(1, grown + dt / 2.4);
          map.triggerRepaint();
        }
        const { look } = town;
        look.grow.value = grown;
        look.centre.value.set(sx, sz);
        look.radius.value = spot.radius;
        look.sweep.value = sweep;
        look.beam.value = beam;
        const eye = map.transform.getCameraLngLat();
        look.eye.value.set(ground.x(eye.lng), map.transform.getCameraAltitude(), ground.z(eye.lat));
        town.dress(cx, cz, zoom);
      }

      edge.visible = true;
      edge.position.set(sx, 0, sz);
      edge.scale.set(spot.radius, Math.max(12, 34 * pixel), spot.radius);

      renderer.resetState();
      renderer.setPixelRatio(1);
      renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      renderer.clearStencil();
      renderer.render(scene, camera);
      renderer.clearStencil();
      renderer.resetState();
    },
    onRemove() {
      town?.dispose();
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) m.dispose();
      });
      sheet.dispose();
      renderer?.dispose();
      renderer = null;
    },
  };

  return {
    layer,
    hasTown: () => town !== null,
    /** True when the loaded town still covers this circle. */
    covers({ lat, lon, radius }: Point & { radius: number }) {
      return town !== null && Math.hypot(town.ground.x(lon), town.ground.z(lat)) + radius <= town.reach + 250;
    },
    setTown(raw: RawTown | null) {
      town?.dispose();
      town = raw && new Town(raw, options.sharp, () => map.triggerRepaint());
      if (town) {
        town.setBase(satellite);
        scene.add(town.group);
        ground = town.ground;
        grown = options.still ? 1 : 0;
      }
      layPins();
      mark();
      map.triggerRepaint();
    },
    setSpot(next: Point & { radius: number }) {
      spot = next;
      ground ??= new Ground(next);
      // Far away from the last town, metres would lose their precision.
      if (!town && Math.hypot(ground.x(next.lon), ground.z(next.lat)) > 4000) ground = new Ground(next);
      layPins();
      mark();
      map.triggerRepaint();
    },
    setPlaces(next: Place[]) {
      places = next;
      picked = -1;
      layPins();
      mark();
      map.triggerRepaint();
    },
    setSweep(degrees: number, on: number) {
      sweep = degrees;
      beam = on;
      map.triggerRepaint();
    },
    setBase(on: boolean) {
      satellite = on;
      town?.setBase(on);
      map.triggerRepaint();
    },
    pick(key: string | null) {
      picked = places.findIndex((p) => p.key === key);
      map.triggerRepaint();
    },
    /** The place whose pin is under a point of the screen. */
    hit(x: number, y: number, reach: number): Place | null {
      if (!ground || map.getZoom() < NEAR) return null;
      const tall = shared.tall.value;
      let best: Place | null = null;
      let least = Infinity;
      for (const p of places) {
        const small = categories[p.category].role === "other";
        const head = project(ground.x(p.lon), tall * (small ? 0.45 : 1), ground.z(p.lat));
        if (head.w <= 0 || head.w >= least) continue;
        const half = (HEAD / 2) * (small ? 0.62 * shared.minor.value : 1) * Math.max(0.72, Math.min(1.4, shared.middle.value / head.w));
        if (Math.hypot(head.x - x, head.y - y) > half + reach) continue;
        [best, least] = [p, head.w];
      }
      return best;
    },
  };
}

export type MapScene = ReturnType<typeof makeScene>;
