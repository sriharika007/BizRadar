/** Side of the picture the test paints. */
export const SIDE = 1024;
/** Chips sleep until they are needed. The first pictures only wake them up. */
const WAKE = 90;
const LONG = 170;

const vertex = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }`;
/** The kind of work a street is made of: looks into a picture, and sums about light. */
const fragment = `#version 300 es
precision highp float;
uniform sampler2D map; uniform float seed; out vec4 colour;
void main() {
  vec2 at = gl_FragCoord.xy / 240.0 + seed;
  vec4 c = vec4(at, seed, 1.0);
  for (int i = 0; i < 24; i++) {
    vec4 t = texture(map, at + c.xy * 0.02);
    vec3 n = normalize(t.xyz + c.yzx * 0.1);
    c = vec4(n * (0.4 + pow(abs(n.x) + 0.01, 1.7)) + sin(c.xyz) * 0.3, max(dot(n, t.xyz), 0.0));
    at += 0.171;
  }
  colour = c;
}`;

/** Pictures painted in a millisecond. The graphics of a good laptop from 2023 paint one. Takes a fifth of a second. */
export function measure(canvas: OffscreenCanvas): number | null {
  const gl = canvas.getContext("webgl2", { powerPreference: "high-performance", antialias: false, depth: false, alpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const noise = new Uint8Array(256 * 256 * 4);
  for (let i = 0, n = 7; i < noise.length; i++) noise[i] = (n = (n * 16807) % 2147483647) >> 8;
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  const seed = gl.getUniformLocation(program, "seed");
  const pixel = new Uint8Array(4);
  const round = (pictures: number) => {
    const from = performance.now();
    for (let i = 0; i < pictures; i++) {
      gl.uniform1f(seed, i * 0.13);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Reading a pixel back waits until all of it is painted.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now() - from;
  };
  round(1);
  const began = performance.now();
  let pictures = 1;
  let best = 0;
  while (true) {
    const ms = round(pictures);
    const gone = performance.now() - began;
    if (gone > WAKE || ms > WAKE) best = Math.max(best, pictures / Math.max(ms, 0.05));
    if (gone > LONG) break;
    // Long enough to be timed well, short enough to be repeated.
    if (ms < 8) pictures *= 2;
  }
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return best;
}
