import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { chase, ink, marigold, merge, paper, tint } from "./parts";

export interface Scout {
  group: THREE.Group;
  /** Everything above the ball. It leans when Scout moves. */
  body: THREE.Group;
  ball: THREE.Object3D;
  /** `look` is where to look, each from -1 to 1. `wave` and `alert` go from 0 to 1. */
  update: (time: number, dt: number, look: { x: number; y: number }, mood?: { wave?: number; alert?: number }) => void;
}

/** A small field robot, about 1.3 units tall, standing on the ground and facing +z. `coat` is what it is painted with. */
export function makeScout(coat?: THREE.Material): Scout {
  const group = new THREE.Group();
  const matt = coat ?? new THREE.MeshLambertMaterial({ vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ color: "#fff3d6" });
  const lamp = new THREE.MeshLambertMaterial({ color: marigold, emissive: marigold, emissiveIntensity: 0.35 });
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  /* Body: an egg on one ball, with the dial from the logo on its chest. */
  const body = new THREE.Group();
  group.add(body);
  const wedge = new THREE.CircleGeometry(0.115, 12, 0, Math.PI / 2).translate(0, 0, 0.004);
  const dial = [tint(new THREE.CircleGeometry(0.15, 28), ink), tint(new THREE.RingGeometry(0.115, 0.13, 28).translate(0, 0, 0.003), paper), tint(wedge, marigold)];
  dial.forEach((d) => d.rotateX(-0.12).translate(0, 0.56, 0.352));
  mesh(
    merge([
      tint(new THREE.SphereGeometry(0.4, 32, 24).scale(1, 1.02, 0.88).translate(0, 0.54, 0), paper),
      tint(new THREE.TorusGeometry(0.335, 0.03, 8, 40).rotateX(Math.PI / 2).scale(1, 1, 0.88).translate(0, 0.3, 0), ink),
      tint(new THREE.CylinderGeometry(0.15, 0.19, 0.12, 24).translate(0, 0.95, 0), ink),
      ...dial,
    ]),
    matt,
    body,
  );
  // The bands on the ball show that it rolls.
  const ball = mesh(
    merge([
      tint(new THREE.SphereGeometry(0.2, 24, 16), ink),
      tint(new THREE.TorusGeometry(0.197, 0.012, 6, 32), marigold),
      tint(new THREE.TorusGeometry(0.197, 0.012, 6, 32).rotateY(Math.PI / 2), paper),
    ]),
    matt,
    group,
  );
  ball.position.y = 0.2;

  const arm = (side: 1 | -1) => {
    const joint = new THREE.Group();
    joint.position.set(side * 0.39, 0.68, 0);
    mesh(
      merge([
        tint(new THREE.SphereGeometry(0.085, 16, 12), ink),
        tint(new THREE.CapsuleGeometry(0.055, 0.2, 6, 14).translate(0, -0.18, 0), paper),
        tint(new THREE.SphereGeometry(0.08, 16, 12).translate(0, -0.34, 0), ink),
      ]),
      matt,
      joint,
    );
    body.add(joint);
    return joint;
  };
  const left = arm(-1);
  const right = arm(1);

  /* Head: turns on its own, faster than the body. */
  const head = new THREE.Group();
  head.position.y = 1.02;
  body.add(head);
  mesh(
    merge([
      tint(new RoundedBoxGeometry(0.92, 0.62, 0.58, 6, 0.25).translate(0, 0.3, 0), paper),
      tint(new RoundedBoxGeometry(0.72, 0.4, 0.12, 5, 0.06).translate(0, 0.3, 0.25), ink),
      tint(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 24).rotateZ(Math.PI / 2).translate(-0.48, 0.3, 0), ink),
      tint(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 24).rotateZ(Math.PI / 2).translate(0.48, 0.3, 0), ink),
      tint(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10).translate(0, 0.68, 0), ink),
    ]),
    matt,
    head,
  );
  const bulb = mesh(new THREE.SphereGeometry(0.07, 20, 14), lamp, head);
  bulb.position.y = 0.82;
  const eyes = [-0.155, 0.155].map((x) => {
    const eye = mesh(new THREE.CapsuleGeometry(0.045, 0.05, 6, 16), glow, head);
    eye.position.set(x, 0.32, 0.315);
    eye.scale.z = 0.35;
    eye.castShadow = false;
    return eye;
  });
  const smile = mesh(new THREE.TorusGeometry(0.075, 0.013, 8, 20, Math.PI * 0.8).rotateZ(-Math.PI * 0.9), glow, head);
  smile.position.set(0, 0.235, 0.314);
  smile.castShadow = false;

  let yaw = 0;
  let pitch = 0;
  let blink = 2;

  return {
    group,
    body,
    ball,
    update(time, dt, look, { wave = 0, alert = 0 } = {}) {
      yaw = chase(yaw, look.x * 0.75, 5, dt);
      pitch = chase(pitch, look.y * 0.32, 5, dt);
      head.rotation.set(-pitch, yaw * 0.7, Math.sin(time * 0.9) * 0.02 - yaw * 0.06);
      body.rotation.set(0, yaw * 0.3, Math.sin(time * 1.1) * 0.012);
      body.position.y = Math.sin(time * 1.7) * 0.018 + 0.02;
      // The eyes lead, the head follows.
      eyes.forEach((eye, i) => {
        eye.position.x = (i ? 0.155 : -0.155) + (look.x - yaw / 0.75) * 0.03 + yaw * 0.025;
        eye.position.y = 0.32 + pitch * 0.06;
      });
      blink -= dt;
      if (blink < 0) blink = 2.2 + ((time * 7.3) % 3);
      const shut = blink < 0.14 ? Math.abs(blink - 0.07) / 0.07 : 1;
      eyes.forEach((eye) => (eye.scale.y = Math.max(0.08, shut) * (1 + alert * 0.25)));
      left.rotation.set(0, 0, -0.32 - Math.sin(time * 1.7) * 0.04);
      right.rotation.set(0, 0, 0.32 + Math.sin(time * 1.7) * 0.04 + wave * (2.15 + Math.sin(time * 9) * 0.32));
      lamp.emissiveIntensity = 0.3 + alert * (0.6 + 0.6 * Math.sin(time * 9));
    },
  };
}
