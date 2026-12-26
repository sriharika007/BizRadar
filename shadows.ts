import * as THREE from "three";

/** The two shadow pictures, as layers of the scene. */
const STILL = 1;
const MOVING = 2;

const mark = (layer: number) => (thing: THREE.Object3D) => {
  thing.traverse((o) => o.layers.enable(layer));
  return thing;
};
/** Things that throw a shadow and never move. */
export const still = mark(STILL);
/** Things whose shadow has to follow them in every frame. */
export const moving = mark(MOVING);

/** How far the sun stands from what it shines on, in metres. */
const AWAY = 210;

/**
 * Shadows used to be half the work of a frame. Houses and trees do not move, so
 * their shadows are drawn once and kept until the visitor has walked on. Only
 * what moves is drawn again, and that in every single frame: a shadow that is
 * one frame late makes cars and people flicker.
 */
export class Shadows {
  private readonly follow = new THREE.DirectionalLight("#ffffff", 0);
  private readonly centre = new THREE.Vector3(Infinity, 0, 0);
  private readonly way = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private stale = true;
  private wait = 0;

  constructor(
    scene: THREE.Scene,
    private readonly sun: THREE.DirectionalLight,
    size: number,
    /** Metres from the middle to the rim. */
    private readonly reach: number,
  ) {
    const { follow } = this;
    for (const [light, half, side, layer] of [
      [sun, reach, size, STILL],
      [follow, 46, Math.min(1536, size / 2), MOVING],
    ] as const) {
      const { shadow } = light;
      light.castShadow = true;
      shadow.mapSize.setScalar(side);
      shadow.camera.layers.set(layer);
      Object.assign(shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: AWAY * 2 });
      shadow.bias = -0.0003;
      shadow.normalBias = 0.05;
    }
    sun.shadow.autoUpdate = false;
    // After the sun, so that the shader finds it in second place.
    scene.add(follow, follow.target);
  }

  /** Something that stands still was built, moved or taken away. */
  changed() {
    this.stale = true;
  }

  /** Whether a place lies where shadows are drawn. */
  covers(x: number, z: number, more: number) {
    return Math.hypot(x - this.centre.x, z - this.centre.z) < this.reach * 1.5 + more;
  }

  /** `middle` is where the visitor looks. */
  update(dt: number, middle: THREE.Vector3, sunWay: THREE.Vector3) {
    this.place(this.follow, middle, sunWay);
    this.wait -= dt;
    const turned = this.way.distanceToSquared(sunWay) > 1e-8;
    const gone = Math.hypot(middle.x - this.centre.x, middle.z - this.centre.z);
    if (gone < this.reach * 0.2 && !(this.wait <= 0 && (this.stale || turned))) return;
    this.stale = false;
    // While the sun moves, its shadows move along. Otherwise there is no hurry.
    this.wait = turned ? 0.04 : 0.12;
    this.way.copy(sunWay);
    this.centre.copy(middle);
    this.place(this.sun, middle, sunWay);
    this.sun.shadow.needsUpdate = true;
  }

  /** Moves a light in whole steps of its picture, so that no edge crawls. */
  private place(light: THREE.DirectionalLight, middle: THREE.Vector3, sunWay: THREE.Vector3) {
    const { at, turn } = this;
    const { camera, mapSize } = light.shadow;
    const step = (camera.right - camera.left) / mapSize.x;
    camera.position.copy(sunWay);
    camera.lookAt(0, 0, 0);
    turn.copy(camera.quaternion).invert();
    at.set(middle.x, 0, middle.z).applyQuaternion(turn);
    at.set(Math.round(at.x / step) * step, Math.round(at.y / step) * step, at.z).applyQuaternion(turn.invert());
    light.target.position.copy(at);
    light.position.copy(at).addScaledVector(sunWay, AWAY);
  }

  dispose() {
    this.follow.dispose();
  }
}
