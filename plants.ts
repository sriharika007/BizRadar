import * as THREE from "three";
import { dice, merge, tint } from "../three/parts";
import type { Surface } from "./floor";
import { extend, type Air } from "./shader";

export const species = ["tree", "palm", "bush", "tuft"] as const;
export type Species = (typeof species)[number];

const SHEET = 256;

/** Leaves, a palm branch and blades of grass, painted side by side. */
function drawLeaves() {
  const canvas = document.createElement("canvas");
  canvas.width = SHEET * 4;
  canvas.height = SHEET;
  const pen = canvas.getContext("2d")!;
  const roll = dice(5);
  const leaf = (x: number, y: number, long: number, turn: number, light: number, warm: number) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.fillStyle = `hsl(${88 - warm * 26} ${44 + warm * 12}% ${light}%)`;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.quadraticCurveTo(long * 0.5, -long * 0.26, long, 0);
    pen.quadraticCurveTo(long * 0.5, long * 0.26, 0, 0);
    pen.fill();
    pen.strokeStyle = `hsl(80 40% ${light + 9}%)`;
    pen.lineWidth = 0.8;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(long * 0.92, 0);
    pen.stroke();
    pen.restore();
  };
  // A full cluster, darker behind, lighter in front.
  const mid = SHEET / 2;
  for (let i = 0; i < 300; i++) {
    const turn = roll() * Math.PI * 2;
    const out = Math.sqrt(roll()) * 96;
    leaf(mid + Math.cos(turn) * out, mid + Math.sin(turn) * out, 18 + roll() * 16, turn + (roll() - 0.5) * 2.2, 17 + (i / 300) * 20 + roll() * 6, roll() * roll());
  }
  // A looser one, so that light falls through.
  for (let i = 0; i < 135; i++) {
    const turn = roll() * Math.PI * 2;
    const out = Math.sqrt(roll()) * 100;
    leaf(SHEET + mid + Math.cos(turn) * out, mid + Math.sin(turn) * out, 17 + roll() * 15, turn + (roll() - 0.5) * 1.6, 20 + (i / 135) * 20 + roll() * 6, roll());
  }
  // Palm: the rib runs up, the leaflets hang to both sides.
  pen.strokeStyle = "#8a8a46";
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(SHEET * 2 + mid, SHEET);
  pen.lineTo(SHEET * 2 + mid, 8);
  pen.stroke();
  for (let i = 0; i < 46; i++) {
    const y = SHEET - 14 - i * 5.1;
    const long = Math.sin(Math.min(1, (i + 6) / 40) * Math.PI * 0.86) * 118;
    for (const side of [-1, 1]) {
      pen.strokeStyle = `hsl(${82 + roll() * 12} 42% ${24 + roll() * 14}%)`;
      pen.lineWidth = 3.4;
      pen.beginPath();
      pen.moveTo(SHEET * 2 + mid, y);
      pen.quadraticCurveTo(SHEET * 2 + mid + side * long * 0.6, y - 16, SHEET * 2 + mid + side * long, y - 22 + roll() * 8);
      pen.stroke();
    }
  }
  // Grass.
  for (let i = 0; i < 46; i++) {
    const x = SHEET * 3 + 92 + roll() * (SHEET - 184);
    const high = 60 + roll() * 180;
    const lean = (x - SHEET * 3 - mid) * 1.5 + (roll() - 0.5) * 90;
    pen.strokeStyle = `hsl(${64 + roll() * 28} 42% ${26 + roll() * 20}%)`;
    pen.lineWidth = 2.4 + roll() * 2.4;
    pen.beginPath();
    pen.moveTo(x, SHEET);
    pen.quadraticCurveTo(x + lean * 0.2, SHEET - high * 0.6, x + lean, SHEET - high);
    pen.stroke();
  }
  // Clear spots keep the colour of the leaves around them, or every edge would turn dark from afar.
  const picture = pen.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = picture;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! > 8) continue;
    data[i] = 74;
    data[i + 1] = 96;
    data[i + 2] = 42;
  }
  const map = new THREE.DataTexture(data, canvas.width, canvas.height, THREE.RGBAFormat);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 });
  map.needsUpdate = true;
  return map;
}

const v = new THREE.Vector3();

/** A leafy card whose light comes from where it sits in the crown, so the crown looks round. */
function card(size: number, at: THREE.Vector3, turn: THREE.Euler, cell: number, heart: THREE.Vector3, reach: number) {
  const g = new THREE.PlaneGeometry(size, size).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(turn)).translate(at.x, at.y, at.z);
  const { position, normal, uv } = g.attributes as Record<"position" | "normal" | "uv", THREE.BufferAttribute>;
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).sub(heart);
    const out = Math.min(1, v.length() / reach);
    const shade = (0.38 + 0.62 * out * out) * (0.72 + 0.28 * Math.max(-1, Math.min(1, v.y / reach)));
    colours.fill(shade, i * 3, i * 3 + 3);
    v.y += reach * 0.25;
    v.normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    uv.setX(i, (uv.getX(i) + cell) / 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return g;
}

/** Wood takes its colour from one clear corner of the picture, which is painted over in the shader. */
function wood(points: [number, number, number][], thick: number, thin: number, sides: number) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(line, points.length * 2, 1, sides);
  const position = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const middle = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = uv.getX(i);
    line.getPoint(Math.min(1, t), middle);
    v.fromBufferAttribute(position, i).sub(middle).multiplyScalar(thick + (thin - thick) * t).add(middle);
    position.setXYZ(i, v.x, v.y, v.z);
    // Below zero marks wood.
    uv.setXY(i, -1, v.y);
  }
  return tint(g, "#7b6a55");
}

function shapes(rich: boolean): Record<Species, THREE.BufferGeometry> {
  const roll = dice(31);
  const turn = () => new THREE.Euler(roll() * Math.PI, roll() * Math.PI, roll() * Math.PI);

  const heart = new THREE.Vector3(0, 4.1, 0);
  const crown: THREE.BufferGeometry[] = [
    wood([[0, -0.1, 0], [0.05, 1.1, 0.03], [-0.04, 2.2, 0], [0.06, 3.4, 0.05]], 0.21, 0.09, 7),
    wood([[-0.02, 1.9, 0], [0.5, 2.7, 0.25], [1.15, 3.5, 0.5]], 0.09, 0.03, 5),
    wood([[0, 2.1, 0], [-0.55, 2.9, 0.2], [-1.2, 3.7, 0.3]], 0.09, 0.03, 5),
    wood([[0, 2.2, 0], [0.1, 3, -0.6], [0.2, 3.8, -1.2]], 0.08, 0.03, 5),
  ];
  const blobs = rich ? 15 : 8;
  for (let i = 0; i < blobs; i++) {
    const a = i * 2.4;
    const high = 1 - (i / (blobs - 1)) * 1.75;
    const wide = Math.sqrt(Math.max(0.05, 1 - high * high * 0.8));
    const at = new THREE.Vector3(Math.cos(a) * wide * 1.45, heart.y + high * 1.2, Math.sin(a) * wide * 1.45);
    for (let k = 0; k < (rich ? 2 : 2); k++) crown.push(card((rich ? 2.0 : 2.7) + roll() * 0.5, at.clone().add(new THREE.Vector3(roll() - 0.5, (roll() - 0.5) * 0.7, roll() - 0.5).multiplyScalar(0.5)), turn(), k % 2, heart, 2.35));
  }

  const top = new THREE.Vector3(0.75, 7.3, 0.2);
  const palm: THREE.BufferGeometry[] = [wood([[0, -0.1, 0], [0.12, 2, 0.02], [0.35, 4.6, 0.1], [0.75, 7.3, 0.2]], 0.17, 0.1, 7)];
  const fronds = rich ? 13 : 8;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + roll() * 0.3;
    const lift = 0.75 - (i % 3) * 0.42;
    const g = new THREE.PlaneGeometry(1.25, 3.1, 1, 4).translate(0, 1.55, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const normal = g.attributes.normal as THREE.BufferAttribute;
    const shade = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const [x, along] = [p.getX(k), p.getY(k)];
      const bend = lift - along * 0.42;
      const out = Math.cos(bend * 0.6) * along;
      p.setXYZ(k, top.x + Math.sin(a) * out + Math.cos(a) * x, top.y + lift * along * 0.75 - along * along * 0.21, top.z + Math.cos(a) * out - Math.sin(a) * x);
      normal.setXYZ(k, Math.sin(a) * 0.4, 0.85, Math.cos(a) * 0.4);
      uv.setX(k, (uv.getX(k) + 2) / 4);
      shade.fill(0.62 + 0.38 * Math.min(1, along / 2), k * 3, k * 3 + 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    palm.push(g);
  }

  const low = new THREE.Vector3(0, 0.35, 0);
  const bush = Array.from({ length: rich ? 7 : 4 }, (_, i) => card(1.35, new THREE.Vector3(Math.cos(i * 2.2) * 0.4, 0.5 + (i % 3) * 0.16, Math.sin(i * 2.2) * 0.4), turn(), i % 2, low, 1.1));
  const tuft = [0, 1, 2].map((i) => card(0.5, new THREE.Vector3(0, 0.23, 0), new THREE.Euler(0, (i / 3) * Math.PI, 0), 3, new THREE.Vector3(0, -0.5, 0), 0.9));
  return { tree: merge(crown), palm: merge(palm), bush: merge(bush), tuft: merge(tuft) };
}

const leafy = {
  pars: "",
  /* Wood keeps its own colour and bark, leaves take the picture. */
  colour: /* glsl */ `
    if (vMapUv.x < -0.5) {
      float bark = texture2D(noiseMap, vWorld.xz * 2.0 + vec2(vWorld.y * 0.35, vWorld.y * 0.1)).g;
      diffuseColor = vec4(vec3(0.2, 0.15, 0.105) * (0.55 + 0.9 * bark), 1.0);
    }`,
};

/** Trees, palms, bushes and grass, and flat pictures of the first three for far away. */
export class Plants {
  readonly shapes: Record<Species, THREE.BufferGeometry>;
  readonly material: THREE.Material;
  readonly farShape: THREE.BufferGeometry;
  readonly farMaterial: THREE.Material;
  private readonly leaves = drawLeaves();
  private readonly picture: THREE.WebGLRenderTarget;

  constructor(renderer: THREE.WebGLRenderer, air: Air, surface: Surface, rich: boolean) {
    this.shapes = shapes(rich);
    const sway = /* glsl */ `
      #ifdef USE_INSTANCING
        float high = max(transformed.y - 0.15, 0.0);
        float gust = sin(time * 1.3 + instanceMatrix[3].x * 0.09 + instanceMatrix[3].z * 0.06);
        float flutter = sin(time * 3.7 + transformed.x * 3.0 + transformed.z * 2.0 + instanceMatrix[3].x);
        transformed.xz += (gust * 0.012 * high + flutter * 0.006 * high) * vec2(1.0, 0.6);
      #endif`;
    this.material = extend(surface({ map: this.leaves, vertexColors: true, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.55 }), air, {
      vertex: sway,
      colour: leafy.colour,
      // The crown is lit as one round thing, whichever side of a card is seen.
      normal: "normal = normalize(vNormal);",
      glow: /* glsl */ `
        if (vMapUv.x > -0.5) {
          // Light that shines through the leaves when one looks towards the sun.
          float through = pow(max(dot(normalize(vWorld - cameraPosition), sunWay), 0.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.1, 0.4) * (through * 0.9 + 0.08) * (1.0 - night * 0.9);
        }`,
    });

    /* Pictures of each kind, taken once with flat light. */
    const cell = 256;
    this.picture = new THREE.WebGLRenderTarget(cell * 3, cell, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace });
    const studio = new THREE.Scene();
    const plain = new THREE.ShaderMaterial({
      uniforms: { leaves: { value: this.leaves } },
      side: THREE.DoubleSide,
      vertexShader: "attribute vec3 color; varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D leaves; varying vec2 vUv; varying vec3 vC; void main() { vec4 c = texture2D(leaves, vUv) * vec4(vC, 1.0); if (vUv.x < -0.5) c = vec4(0.2, 0.15, 0.105, 1.0); if (c.a < 0.4) discard; gl_FragColor = vec4(sqrt(c.rgb), 1.0); }",
    });
    const subject = new THREE.Mesh(this.shapes.tree, plain);
    studio.add(subject);
    const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
    const sizes: [Species, number, number][] = [["tree", 2.9, 6.6], ["palm", 3.9, 9.4], ["bush", 1.2, 1.6]];
    const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), auto: renderer.autoClear };
    renderer.setClearAlpha(0);
    renderer.autoClear = false;
    renderer.setRenderTarget(this.picture);
    renderer.clear();
    sizes.forEach(([name, half, high], i) => {
      subject.geometry = this.shapes[name];
      Object.assign(eye, { left: -half, right: half, top: high, bottom: 0 });
      eye.position.set(0, 0, 20);
      eye.updateProjectionMatrix();
      this.picture.viewport.set(i * cell, 0, cell, cell);
      renderer.setRenderTarget(this.picture);
      renderer.render(studio, eye);
    });
    this.picture.viewport.set(0, 0, cell * 3, cell);
    renderer.setRenderTarget(before.target);
    renderer.setClearAlpha(before.alpha);
    renderer.autoClear = before.auto;
    plain.dispose();

    /* Two crossed pictures per plant. Each corner knows the size of every kind. */
    const position: number[] = [];
    const corner: number[] = [];
    const index: number[] = [];
    for (const [q, turn] of [0, Math.PI / 2].entries())
      for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
        position.push(Math.cos(turn) * x, y, Math.sin(turn) * x);
        corner.push(x * 0.5 + 0.5, y);
        if (x === -1 && y === 0) index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
      }
    this.farShape = new THREE.BufferGeometry();
    this.farShape.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    this.farShape.setAttribute("normal", new THREE.Float32BufferAttribute(position.map((p, i) => (i % 3 === 1 ? 0.5 + p * 0.5 : p * 0.7)), 3));
    this.farShape.setAttribute("uv", new THREE.Float32BufferAttribute(corner, 2));
    this.farShape.setIndex(index);
    this.farMaterial = extend(surface({ alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.55 }), air, {
      uniforms: { crowns: { value: this.picture.texture } },
      vertexPars: "varying vec2 vCrown;\nattribute float kind;",
      vertex: /* glsl */ `
        vec2 room = kind < 0.5 ? vec2(2.9, 6.6) : kind < 1.5 ? vec2(3.9, 9.4) : vec2(1.2, 1.6);
        transformed *= vec3(room.x, room.y, room.x);
        vCrown = vec2((uv.x + kind) / 3.0, uv.y);`,
      pars: "uniform sampler2D crowns;\nvarying vec2 vCrown;",
      colour: "vec4 crown = texture2D(crowns, vCrown); diffuseColor.rgb *= crown.rgb * crown.rgb / max(crown.a * crown.a, 0.05) * 0.58; diffuseColor.a = crown.a;",
      normal: "normal = normalize(vNormal);",
      glow: "totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, 1.1, 0.4) * (pow(max(dot(normalize(vWorld - cameraPosition), sunWay), 0.0), 3.0) * 0.5 + 0.07) * max(0.0, 1.0 - night * 1.9);",
    });
  }

  dispose() {
    this.leaves.dispose();
    this.picture.dispose();
    Object.values(this.shapes).forEach((g) => g.dispose());
    this.farShape.dispose();
    this.material.dispose();
    this.farMaterial.dispose();
  }
}
