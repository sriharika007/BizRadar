import * as THREE from "three";
import type { Surface } from "./floor";
import type { Housed } from "./places";
import { extend, type Air } from "./shader";
import { still } from "./shadows";
import { storeysOf } from "./houses";
import { chance } from "./town";

const WIDTH = 512;
const HEIGHT = 144;
/** How many boards are painted at once. */
const BOARDS = 72;

const looks = {
  rival: { board: "#b8245f", words: "#ffffff", line: "#ffd9e6" },
  demand: { board: "#0a5f92", words: "#ffffff", line: "#cfe8f7" },
  other: [
    { board: "#f3ecd9", words: "#1f3a3d", line: "#8a6a35" },
    { board: "#2c4a3b", words: "#f7f1de", line: "#d6c58f" },
    { board: "#5a3527", words: "#f9edd6", line: "#e3bf7c" },
    { board: "#e9e7e0", words: "#7a2f1d", line: "#4c5b5c" },
  ],
};

interface Board {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  pen: CanvasRenderingContext2D;
  map: THREE.CanvasTexture;
  of: string | null;
}

/** Name boards over the doors. The closest places get one, repainted as the visitor moves on. */
export class Signs {
  readonly group = new THREE.Group();
  /** Told where a board was hung, so that its shadow gets drawn. */
  onHung: (x: number, z: number) => void = () => {};
  private readonly boards: Board[] = [];
  private readonly free: Board[] = [];
  private readonly shown = new Map<string, Board>();
  private readonly shape = new THREE.BoxGeometry(1, 1, 0.1);
  private readonly font: string;
  private places: Housed[] = [];
  private queue: Housed[] = [];
  private at = { x: Infinity, z: Infinity };

  constructor(
    private readonly air: Air,
    private readonly surface: Surface,
    private readonly reach: number,
  ) {
    this.font = getComputedStyle(document.body).fontFamily || "sans-serif";
  }

  set(places: Housed[]) {
    // Two names on one wall hang side by side or one above the other.
    this.places = places;
    for (const [key, board] of this.shown) if (!places.some((p) => p.key === key)) this.take(key, board);
    this.at = { x: Infinity, z: Infinity };
  }

  private take(key: string, board: Board) {
    board.mesh.visible = false;
    board.of = null;
    this.shown.delete(key);
    this.free.push(board);
  }

  private make(): Board {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const material = extend(this.surface({ map, roughness: 0.55 }), this.air, {
      colour: "diffuseColor.rgb *= 0.86 + 0.22 * texture2D(noiseMap, vWorld.xz * 0.4 + vWorld.y * 0.5).r;",
      // Pale boards are lit less, so that all of them can be read at night.
      glow: "totalEmissiveRadiance += diffuseColor.rgb * night * mix(0.7, 0.1, dot(diffuseColor.rgb, vec3(0.33)));",
    });
    const mesh = new THREE.Mesh(this.shape, material);
    mesh.castShadow = true;
    mesh.visible = false;
    this.group.add(still(mesh));
    const board = { mesh, map, pen: canvas.getContext("2d")!, of: null };
    this.boards.push(board);
    return board;
  }

  /** The place whose board a ray meets, and how far away it is. */
  hit(ray: THREE.Raycaster) {
    const [first] = ray.intersectObjects(this.boards.filter((b) => b.mesh.visible).map((b) => b.mesh), false);
    const board = first && this.boards.find((b) => b.mesh === first.object);
    return board?.of ? { key: board.of, away: first!.distance } : null;
  }

  /** Paints and hangs at most one board per call. */
  update(x: number, z: number) {
    if (Math.hypot(x - this.at.x, z - this.at.z) > 9) {
      this.at = { x, z };
      const near = this.places
        .map((p) => ({ p, d: Math.hypot(p.dx - x, p.dz - z) }))
        .filter(({ d }) => d < this.reach)
        .sort((a, b) => a.d - b.d)
        .slice(0, BOARDS);
      const keep = new Set(near.map(({ p }) => p.key));
      for (const [key, board] of this.shown) if (!keep.has(key)) this.take(key, board);
      this.queue = near.map(({ p }) => p).filter((p) => !this.shown.has(p.key));
    }
    const next = this.queue.shift();
    if (!next || this.shown.has(next.key)) return;
    const board = this.free.pop() ?? this.make();
    board.of = next.key;
    this.shown.set(next.key, board);
    this.hang(board, next);
    this.onHung(board.mesh.position.x, board.mesh.position.z);
  }

  private hang({ mesh, pen, map }: Board, p: Housed) {
    const look = p.role === "other" ? looks.other[Math.floor(chance(p.x, p.z) * looks.other.length)]! : looks[p.role];
    paint(pen, this.font, p.name || sentence(p.kind), p.name ? p.kind : "", look);
    map.needsUpdate = true;
    mesh.visible = true;
    const { wall, building } = p;
    if (!wall || !building) {
      // No house near: it stands on two feet by the road.
      mesh.scale.set(2.6, 0.73, 0.6);
      mesh.position.set(p.x, 1.9, p.z);
      mesh.rotation.set(0, chance(p.x, p.z) * 6.28, 0);
      return;
    }
    const mates = this.places.filter((o) => o.building === building);
    const mine = mates.indexOf(p);
    const wide = Math.min(4.6, Math.max(1.6, Math.min(wall.long - 0.3, 4.6)));
    const across = Math.max(1, Math.floor((wall.long - 0.2) / (wide + 0.15)));
    const [column, row] = [mine % across, Math.floor(mine / across)];
    const along = mates.length === 1 ? (p.dx - wall.x) * wall.rx + (p.dz - wall.z) * wall.rz : ((column + 0.5) / Math.min(across, mates.length)) * wall.long;
    const middle = Math.max(wide / 2 + 0.1, Math.min(wall.long - wide / 2 - 0.1, along));
    const high = wide * (HEIGHT / WIDTH);
    const storey = building.top / storeysOf(building.top);
    // On the slab over the ground floor, and further up for the neighbours above.
    const y = Math.min(building.top + 0.55, Math.min(storey - 0.05, 2.95) + high / 2 + 0.1 + row * (high + 0.12));
    const out = row === 0 && building.top > 3.4 ? 1.12 : 0.12;
    mesh.scale.set(wide, high, 1);
    mesh.position.set(wall.x + wall.rx * middle + wall.nx * out, y, wall.z + wall.rz * middle + wall.nz * out);
    mesh.rotation.set(0, Math.atan2(wall.nx, wall.nz), 0);
  }

  /** A sample for the graphics card to meet early. */
  sample() {
    const board = this.make();
    this.free.push(board);
    paint(board.pen, this.font, "Scout", "", looks.other[0]!);
    board.mesh.visible = true;
    return board.mesh;
  }

  dispose() {
    this.shape.dispose();
    for (const b of this.boards) {
      b.map.dispose();
      b.mesh.material.dispose();
    }
  }
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function paint(pen: CanvasRenderingContext2D, font: string, name: string, kind: string, look: { board: string; words: string; line: string }) {
  pen.fillStyle = look.board;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.strokeStyle = look.line;
  pen.lineWidth = 4;
  pen.strokeRect(7, 7, WIDTH - 14, HEIGHT - 14);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const room = WIDTH - 44;
  let size = 62;
  const fit = (text: string) => {
    pen.font = `700 ${size}px ${font}`;
    return pen.measureText(text).width <= room;
  };
  while (size > 30 && !fit(name)) size -= 4;
  let text = name;
  while (!fit(text) && text.length > 4) text = `${text.slice(0, -2).trimEnd()}…`;
  pen.fillStyle = look.words;
  pen.fillText(text, WIDTH / 2, kind ? 60 : 76);
  if (!kind) return;
  pen.font = `500 27px ${font}`;
  pen.fillStyle = look.line;
  pen.fillText(kind, WIDTH / 2, 113, room);
}

