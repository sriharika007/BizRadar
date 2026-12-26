import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { chase, dice, ink, marigold, merge, paper, tint } from "../three/parts";
import { extend, type Air } from "./shader";
import type { Surface } from "./floor";

/** Where the two nozzles end, seen from the middle of Scout's body. */
const NOZZLES = [-0.19, 0.19] as const;
const LOW = 0.2;
const BACK = -0.47;
const SPARKS = 46;

export interface Jetpack {
  group: THREE.Group;
  /** `push` goes from 0, off, to 1. `drift` is how fast Scout moves, as Scout sees it. */
  update: (dt: number, push: number, drift: THREE.Vector3) => void;
}

/** Two tanks, two burners and the pipework between them, strapped to Scout's back. */
export function makeJetpack(air: Air, coat: THREE.Material, surface: Surface): Jetpack {
  const group = new THREE.Group();
  const metal = extend(surface({ color: "#b9bec0", roughness: 0.4, metalness: 0.95 }), air);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const plain = (g: THREE.BufferGeometry) => tint(g, "#ffffff");
  const painted: THREE.BufferGeometry[] = [];
  const bright: THREE.BufferGeometry[] = [];

  for (const x of NOZZLES) {
    const out = Math.sign(x);
    painted.push(
      // Tank, with its dome and two dark bands.
      tint(new THREE.CapsuleGeometry(0.125, 0.36, 10, 28).translate(x, 0.62, BACK), marigold),
      tint(new THREE.CylinderGeometry(0.1285, 0.1285, 0.035, 28).translate(x, 0.75, BACK), ink),
      tint(new THREE.CylinderGeometry(0.1285, 0.1285, 0.035, 28).translate(x, 0.49, BACK), ink),
      // Fin.
      tint(fin().rotateY(out > 0 ? 0 : Math.PI).translate(x + out * 0.11, 0.4, BACK), paper),
      tint(new RoundedBoxGeometry(0.03, 0.05, 0.1, 2, 0.01).translate(x + out * 0.285, 0.395, BACK - 0.02), marigold),
    );
    bright.push(
      // Valve on top.
      new THREE.CylinderGeometry(0.03, 0.04, 0.05, 16).translate(x, 0.945, BACK),
      new THREE.TorusGeometry(0.035, 0.008, 8, 20).rotateX(Math.PI / 2).translate(x, 0.985, BACK),
      // Burner: throat, bell and rim.
      new THREE.CylinderGeometry(0.075, 0.05, 0.07, 20).translate(x, 0.335, BACK),
      new THREE.LatheGeometry([[0.05, 0.31], [0.062, 0.29], [0.085, 0.25], [0.105, LOW], [0.098, LOW], [0.078, 0.25], [0.05, 0.29]].map(([r, y]) => new THREE.Vector2(r, y)), 24).translate(x, 0, BACK),
      new THREE.TorusGeometry(0.102, 0.007, 8, 28).rotateX(Math.PI / 2).translate(x, LOW, BACK),
    );
    for (let k = 0; k < 6; k++) {
      const turn = (k / 6) * Math.PI * 2;
      bright.push(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8).translate(x + Math.cos(turn) * 0.062, 0.373, BACK + Math.sin(turn) * 0.062));
    }
    // Fuel line from the valve to the engine.
    const pipe = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.94, BACK - 0.03), new THREE.Vector3(x * 0.75, 0.93, BACK - 0.13), new THREE.Vector3(x * 0.35, 0.8, BACK - 0.13), new THREE.Vector3(x * 0.25, 0.68, BACK - 0.08)]);
    bright.push(new THREE.TubeGeometry(pipe, 20, 0.013, 8));
  }
  // Engine between the tanks, with cooling slots and a gauge.
  painted.push(
    tint(new RoundedBoxGeometry(0.2, 0.42, 0.18, 4, 0.04).translate(0, 0.6, BACK + 0.02), ink),
    tint(new RoundedBoxGeometry(0.44, 0.1, 0.12, 3, 0.03).translate(0, 0.55, BACK + 0.08), ink),
    tint(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0.72, BACK - 0.075), paper),
    tint(new THREE.BoxGeometry(0.008, 0.038, 0.004).translate(0, 0.014, 0).rotateZ(-0.7).translate(0, 0.72, BACK - 0.088), "#c42b2b"),
  );
  for (let i = 0; i < 5; i++) bright.push(new THREE.BoxGeometry(0.14, 0.011, 0.01).translate(0, 0.46 + i * 0.032, BACK - 0.074));
  bright.push(new THREE.TorusGeometry(0.052, 0.006, 8, 28).translate(0, 0.72, BACK - 0.082));
  // Straps around the shoulders.
  for (const x of [-0.24, 0.24]) painted.push(tint(new THREE.TorusGeometry(0.31, 0.02, 8, 28, Math.PI * 0.92).rotateY(Math.PI / 2).rotateX(-0.2).scale(1, 0.72, 1.02).translate(x, 0.72, 0), ink));
  add(merge(painted), coat);
  add(merge(bright.map(plain)), metal);

  const lamp = new THREE.MeshBasicMaterial({ color: "#58ffb0" });
  const light = add(new THREE.SphereGeometry(0.013, 10, 8), lamp);
  light.position.set(0.06, 0.785, BACK - 0.072);
  light.castShadow = false;

  /* Fire: a bright core inside a longer, softer flame, and sparks that fall behind. */
  const heat = { value: 0 };
  const drift = { value: new THREE.Vector3() };
  const flame = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { time: air.time, noiseMap: air.noiseMap, heat, drift },
    vertexShader: /* glsl */ `
uniform float heat; uniform vec3 drift; uniform float time; attribute float phase; varying vec2 vAt; varying vec3 vN; varying vec3 vV;
void main() {
  vAt = vec2(uv.x, 1.0 - uv.y);
  vec3 p = position;
  float down = vAt.y;
  float flick = 0.86 + 0.14 * sin(time * 47.0 + phase * 9.0) * sin(time * 31.0);
  p.y = ${LOW.toFixed(2)} - (${LOW.toFixed(2)} - p.y) * (0.25 + heat) * flick;
  p.xz -= drift.xz * down * down * 0.018;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform float heat; uniform float time; uniform sampler2D noiseMap; varying vec2 vAt; varying vec3 vN; varying vec3 vV;
void main() {
  float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float n = texture2D(noiseMap, vec2(vAt.x * 0.5, vAt.y * 0.3 - time * 1.1)).g;
  float body = core * (1.0 - vAt.y) * (0.55 + n);
  vec3 c = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.72, 0.28), smoothstep(0.15, 0.7, body));
  c = mix(c, vec3(0.75, 0.88, 1.0), smoothstep(0.75, 1.25, body + (0.28 - vAt.y)));
  gl_FragColor = vec4(c * body * 2.6 * min(1.0, heat * 3.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const jets = NOZZLES.map((x, i) => {
    const g = new THREE.CylinderGeometry(0.088, 0.012, 1.15, 20, 10, true).translate(x, LOW - 1.15 / 2, BACK);
    g.setAttribute("phase", new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count).fill(i), 1));
    return g;
  });
  const fire = add(merge(jets), flame);
  fire.castShadow = false;
  fire.frustumCulled = false;

  const roll = dice(9);
  const spark = new THREE.BufferGeometry();
  const count = SPARKS * 2;
  spark.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => (i % 3 === 0 ? NOZZLES[Math.floor(i / 3) % 2]! : i % 3 === 1 ? LOW : BACK)), 3));
  spark.setAttribute("way", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 3 ? roll() : (roll() - 0.5) * 2)), 4));
  const dust = new THREE.Points(
    spark,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { time: air.time, heat, drift, size: { value: 1 } },
      vertexShader: /* glsl */ `
uniform float time; uniform float heat; uniform vec3 drift; attribute vec4 way; varying float vLife;
void main() {
  float life = fract(time * (1.1 + way.w * 0.8) + way.w * 7.0);
  vLife = life;
  vec3 p = position + vec3(way.x * 0.35 * life, -1.9 * life * (0.6 + heat) + way.y * 0.12, way.z * 0.35 * life) - drift * life * 0.05;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.0 - life) * (20.0 + way.w * 26.0) / -mv.z;
}`,
      fragmentShader: /* glsl */ `
uniform float heat; varying float vLife;
void main() {
  float r = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(mix(vec3(1.0, 0.74, 0.32), vec3(0.9, 0.2, 0.05), vLife) * (1.0 - smoothstep(0.1, 0.5, r)) * (1.0 - vLife) * 1.8 * min(1.0, heat * 2.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  dust.frustumCulled = false;
  group.add(dust);

  let hot = 0;
  return {
    group,
    update(dt, push, speed) {
      hot = chase(hot, push, push > hot ? 9 : 4, dt);
      heat.value = hot;
      drift.value.copy(speed);
      fire.visible = dust.visible = hot > 0.02;
      lamp.color.set(hot > 0.05 ? "#ffb347" : "#58ffb0");
    },
  };
}

function fin() {
  const shape = new THREE.Shape([[0, 0.16], [0.17, 0.03], [0.17, -0.05], [0, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }).translate(0, 0, -0.006);
}
