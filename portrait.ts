import * as THREE from "three";
import { chase, disposeAll } from "./parts";
import { makeScout } from "./scout";

export interface PortraitStage {
  setListening: (on: boolean) => void;
  /** A short look down at the answer that has just been written. */
  glance: () => void;
  wave: () => void;
  close: () => void;
}

/** Scout alone in a small canvas. Throws when the browser cannot draw it. */
export function openPortrait(slot: HTMLElement): PortraitStage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  canvas.className = "block size-full";
  canvas.setAttribute("aria-hidden", "true");
  slot.append(canvas);

  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight("#fff6e4", 2.3);
  sun.position.set(-2, 4, 5);
  scene.add(new THREE.HemisphereLight("#ffffff", "#9db5ae", 1.9), sun);
  const scout = makeScout();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#0b3b40", transparent: true, opacity: 0.14 }));
  scene.add(scout.group, shadow);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);

  const fit = () => {
    const width = Math.max(1, slot.clientWidth);
    const height = Math.max(1, slot.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Tall slot: the whole robot. Short slot: head and shoulders.
    const close = THREE.MathUtils.clamp((208 - height) / 96, 0, 1);
    camera.position.set(0, 1.25 + close * 0.2, 5.6 - close * 1.7);
    camera.lookAt(0, 0.98 + close * 0.3, 0);
    camera.updateProjectionMatrix();
  };
  const sized = new ResizeObserver(fit);
  sized.observe(slot);
  fit();

  const look = { x: 0, y: 0 };
  let listening = false;
  let alert = 0;
  let glanceLeft = 0;
  let waveLeft = 1.6;
  let wave = 0;
  const follow = (e: PointerEvent) => {
    const box = slot.getBoundingClientRect();
    look.x = THREE.MathUtils.clamp((e.clientX - box.left - box.width / 2) / 260, -1, 1);
    look.y = THREE.MathUtils.clamp(-(e.clientY - box.top - box.height / 2) / 320, -1, 1);
  };
  addEventListener("pointermove", follow, { passive: true });

  let frame = 0;
  let last = performance.now();
  let time = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    glanceLeft = Math.max(0, glanceLeft - dt);
    waveLeft = Math.max(0, waveLeft - dt);
    wave = chase(wave, waveLeft > 0 ? 1 : 0, 7, dt);
    alert = chase(alert, listening ? 1 : 0, 6, dt);
    const at = glanceLeft > 0 ? { x: 0, y: -0.9 } : listening ? { x: 0.12, y: 0.15 } : look;
    scout.update(time, dt, at, { wave, alert });
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(loop);

  return {
    setListening(on) {
      listening = on;
    },
    glance() {
      glanceLeft = 1.3;
    },
    wave() {
      waveLeft = 1.5;
    },
    close() {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", follow);
      sized.disconnect();
      disposeAll(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
