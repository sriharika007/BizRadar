import * as THREE from "three";

/** Collects many painted boxes and flat shapes into one draw. */
export class Boxes {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly colour: number[] = [];
  private readonly index: number[] = [];

  get empty() {
    return this.index.length === 0;
  }

  private face(p: number[][], n: readonly number[], c: THREE.Color) {
    const at = this.position.length / 3;
    for (const corner of p) {
      this.position.push(corner[0]!, corner[1]!, corner[2]!);
      this.normal.push(n[0]! * 127, n[1]! * 127, n[2]! * 127, 0);
      this.colour.push(c.r * 255, c.g * 255, c.b * 255, 255);
    }
    this.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /**
   * A box standing on `y`. `rx, rz` points along its width. Its depth lies to the
   * left of that. `top` shrinks the upper end.
   */
  box(x: number, y: number, z: number, wide: number, high: number, deep: number, rx: number, rz: number, c: THREE.Color, top = 1) {
    const [w, d] = [wide / 2, deep / 2];
    const [nx, nz] = [-rz, rx];
    const at = (a: number, b: number, up: number): number[] => {
      const k = up ? top : 1;
      return [x + rx * a * w * k + nx * b * d * k, y + up * high, z + rz * a * w * k + nz * b * d * k];
    };
    this.face([at(-1, 1, 0), at(-1, 1, 1), at(1, 1, 1), at(1, 1, 0)].reverse(), [nx, 0, nz], c);
    this.face([at(1, -1, 0), at(1, -1, 1), at(-1, -1, 1), at(-1, -1, 0)].reverse(), [-nx, 0, -nz], c);
    this.face([at(1, 1, 0), at(1, 1, 1), at(1, -1, 1), at(1, -1, 0)].reverse(), [rx, 0, rz], c);
    this.face([at(-1, -1, 0), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, 0)].reverse(), [-rx, 0, -rz], c);
    this.face([at(-1, 1, 1), at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1)].reverse(), [0, 1, 0], c);
    if (y > 0.4) this.face([at(-1, -1, 0), at(-1, 1, 0), at(1, 1, 0), at(1, -1, 0)].reverse(), [0, -1, 0], c);
  }

  build(material: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(this.normal), 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(this.colour), 4, true));
    g.setIndex(this.index);
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

/** Flat quads with a picture on them. */
export class Quads {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly index: number[] = [];

  get empty() {
    return this.index.length === 0;
  }

  /** Corners go round, starting at the lower left. */
  add(corners: [number, number, number][], n: readonly [number, number, number], u: number, v: number) {
    const at = this.position.length / 3;
    corners.forEach((c, i) => {
      this.position.push(...c);
      this.normal.push(...n);
      this.uv.push(i === 1 || i === 2 ? u : 0, i > 1 ? v : 0);
    });
    this.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  build(material: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.index);
    const mesh = new THREE.Mesh(g, material);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}
