import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { Governor } from "./governor";

/** Draws one shader over a whole picture. */
class Sheet {
  readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(uniforms: Record<string, THREE.IUniform>, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) {
    this.material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `varying vec2 vUv;\n${fragmentShader}`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      ...more,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  draw(renderer: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null) {
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}

const picture = (value: THREE.Texture | null = null): THREE.IUniform<THREE.Texture | null> => ({ value });
/** How many times the glow is halved. Each step reaches twice as far. */
const HALVES = 5;

/*
 * Glow around lamps, and light that falls between the houses. All of it is
 * worked out on a picture a quarter as wide, so it costs little, and nothing in
 * it can grow without end: one bright speck on a car must never light up the
 * street around it.
 */
class Glow {
  private readonly steps = Array.from({ length: HALVES }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  private readonly beams = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly bright = new Sheet(
    { from: picture(), texel: { value: new THREE.Vector2() }, least: { value: 1 } },
    /* glsl */ `
uniform sampler2D from; uniform vec2 texel; uniform float least;
vec4 part(vec2 off) {
  vec3 c = clamp(texture2D(from, vUv + off * texel).rgb, 0.0, 4.0);
  float light = dot(c, vec3(0.3, 0.6, 0.1));
  // A single bright point counts for less than a bright patch, so it cannot sparkle.
  return vec4(c * smoothstep(least, least + 0.55, light), 1.0) / (1.0 + light);
}
void main() {
  vec4 sum = part(vec2(-1.0)) + part(vec2(1.0, -1.0)) + part(vec2(-1.0, 1.0)) + part(vec2(1.0));
  gl_FragColor = vec4(sum.rgb / sum.a, 1.0);
}`,
  );
  private readonly down = new Sheet(
    { from: picture(), texel: { value: new THREE.Vector2() } },
    /* glsl */ `
uniform sampler2D from; uniform vec2 texel;
void main() {
  vec3 c = texture2D(from, vUv).rgb * 4.0;
  c += texture2D(from, vUv + texel).rgb + texture2D(from, vUv - texel).rgb;
  c += texture2D(from, vUv + vec2(texel.x, -texel.y)).rgb + texture2D(from, vUv + vec2(-texel.x, texel.y)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`,
  );
  private readonly up = new Sheet(
    { from: picture(), texel: { value: new THREE.Vector2() }, share: { value: 1 } },
    /* glsl */ `
uniform sampler2D from; uniform vec2 texel; uniform float share;
void main() {
  vec3 c = texture2D(from, vUv + vec2(texel.x * 2.0, 0.0)).rgb + texture2D(from, vUv - vec2(texel.x * 2.0, 0.0)).rgb;
  c += texture2D(from, vUv + vec2(0.0, texel.y * 2.0)).rgb + texture2D(from, vUv - vec2(0.0, texel.y * 2.0)).rgb;
  c += 2.0 * (texture2D(from, vUv + texel).rgb + texture2D(from, vUv - texel).rgb);
  c += 2.0 * (texture2D(from, vUv + vec2(texel.x, -texel.y)).rgb + texture2D(from, vUv + vec2(-texel.x, texel.y)).rgb);
  gl_FragColor = vec4(c / 12.0 * share, 1.0);
}`,
    { blending: THREE.AdditiveBlending, transparent: true },
  );
  private readonly rays = new Sheet(
    { from: picture(), sun: { value: new THREE.Vector3() }, ratio: { value: 1 } },
    /* glsl */ `
uniform sampler2D from; uniform vec3 sun; uniform float ratio;
void main() {
  // Light that passes between the houses and leaves, gathered on the way to the sun.
  vec2 way = (sun.xy - vUv) / 26.0;
  vec2 at = vUv + way * 0.5;
  float light = 0.0;
  float fade = 1.0;
  for (int i = 0; i < 24; i++) {
    light += min(dot(texture2D(from, clamp(at, 0.002, 0.998)).rgb, vec3(0.3, 0.6, 0.1)), 1.6) * fade;
    fade *= 0.95;
    at += way;
  }
  vec2 off = (vUv - sun.xy) * vec2(ratio, 1.0);
  gl_FragColor = vec4(vec3(light * 0.015 * sun.z * exp(-dot(off, off) * 1.4)), 1.0);
}`,
  );

  get light() {
    return this.steps[0]!.texture;
  }
  get beam() {
    return this.beams.texture;
  }

  size(width: number, height: number) {
    this.steps.forEach((t, i) => t.setSize(Math.max(2, Math.ceil(width / 4 / 2 ** i)), Math.max(2, Math.ceil(height / 4 / 2 ** i))));
    this.beams.setSize(this.steps[1]!.width, this.steps[1]!.height);
  }

  draw(renderer: THREE.WebGLRenderer, scene: THREE.WebGLRenderTarget, least: number, sun: THREE.Vector3) {
    const { steps, bright, down, up, rays } = this;
    const from = (sheet: Sheet, source: THREE.WebGLRenderTarget) => {
      sheet.material.uniforms.from!.value = source.texture;
      sheet.material.uniforms.texel?.value.set(1 / source.width, 1 / source.height);
    };
    from(bright, scene);
    bright.material.uniforms.least!.value = least;
    bright.draw(renderer, steps[0]!);
    if (sun.z > 0.001) {
      from(rays, steps[0]!);
      rays.material.uniforms.sun!.value.copy(sun);
      rays.material.uniforms.ratio!.value = scene.width / scene.height;
      rays.draw(renderer, this.beams);
    }
    for (let i = 1; i < HALVES; i++) {
      from(down, steps[i - 1]!);
      down.draw(renderer, steps[i]!);
    }
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = HALVES - 1; i > 0; i--) {
      from(up, steps[i]!);
      up.material.uniforms.share!.value = 0.85;
      up.draw(renderer, steps[i - 1]!);
    }
    renderer.autoClear = clear;
  }

  dispose() {
    for (const t of [...this.steps, this.beams]) t.dispose();
    for (const s of [this.bright, this.down, this.up, this.rays]) s.dispose();
  }
}

/** Draws the picture, with glow and rays of light where the device can carry them. */
export class Look {
  private readonly target: THREE.WebGLRenderTarget | null = null;
  private readonly glow: Glow | null = null;
  private readonly finish: Sheet | null = null;
  private readonly at = new THREE.Vector3();
  private readonly sun = new THREE.Vector3();
  private width = 1;
  private height = 1;
  readonly governor: Governor;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    /** The most pixels per point of the screen. */
    private readonly dpr: number,
    effects: boolean,
    smooth: number,
    /** Called when fewer pixels are not enough to keep the walk smooth. */
    tired: () => void,
  ) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.governor = new Governor(renderer.getContext() as WebGL2RenderingContext, () => this.size(this.width, this.height), tired);
    if (!effects) return;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: smooth, resolveDepthBuffer: false });
    this.glow = new Glow();
    this.finish = new Sheet(
      { from: picture(this.target.texture), glow: picture(this.glow.light), beam: picture(this.glow.beam), tint: { value: new THREE.Color() }, strength: { value: 0 }, rays: { value: 0 } },
      /* glsl */ `
uniform sampler2D from; uniform sampler2D glow; uniform sampler2D beam; uniform vec3 tint; uniform float strength; uniform float rays;
void main() {
  vec3 c = clamp(texture2D(from, vUv).rgb, 0.0, 64.0) + texture2D(glow, vUv).rgb * strength;
  if (rays > 0.0) c += tint * texture2D(beam, vUv).r;
  vec2 edge = vUv - 0.5;
  c *= 1.0 - dot(edge, edge) * 0.34;
  // Always solid. Where a picture lets the page through, screens differ in what they show.
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Too little to see, and enough to keep the sky free of bands.
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`,
      { toneMapped: true },
    );
  }

  size(width: number, height: number) {
    [this.width, this.height] = [width, height];
    const { renderer, camera, target } = this;
    const ratio = Math.max(0.5, Math.min(devicePixelRatio, this.dpr) * this.governor.scale);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const { width: w, height: h } = renderer.domElement;
    target?.setSize(w, h);
    this.glow?.size(w, h);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  draw(exposure: number, night: number, sunWay: THREE.Vector3, sunLight: THREE.Color) {
    const { renderer, scene, camera, target, glow, finish, governor } = this;
    renderer.toneMappingExposure = exposure;
    governor.begin();
    if (!target || !glow || !finish) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      // Leaves and railings leave see-through edges behind, and the page must not show through them.
      const gl = renderer.getContext();
      gl.colorMask(false, false, false, true);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.colorMask(true, true, true, true);
    } else {
      const { at, sun } = this;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      at.copy(sunWay).multiplyScalar(1000).add(camera.position).project(camera);
      const ahead = at.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(at.x, at.y) - 0.9) / 0.8) : 0;
      sun.set(at.x / 2 + 0.5, at.y / 2 + 0.5, ahead * (1 - night));
      if (!governor.lean) glow.draw(renderer, target, 1.05 - night * 0.45, sun);
      const u = finish.material.uniforms;
      u.strength!.value = governor.lean ? 0 : 0.03 + night * 0.09;
      u.rays!.value = governor.lean ? 0 : sun.z;
      u.tint!.value.copy(sunLight);
      finish.draw(renderer, null);
    }
    governor.end();
  }

  dispose() {
    this.governor.dispose();
    this.target?.dispose();
    this.glow?.dispose();
    this.finish?.dispose();
  }
}
