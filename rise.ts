import * as THREE from "three";

/**
 * Lets a crowd of instances rise out of the ground by changing one number.
 *
 * Every instance is stored once, at full size, with the moment its turn comes.
 * The graphics card works out how far each has risen. Moving them from here
 * instead means sending every position again on every frame, and the page stops
 * for a moment while someone scrolls.
 */
export function makeRiser(base: THREE.MeshLambertMaterial) {
  const level = { value: 0 };

  function teach<M extends THREE.Material>(material: M, whole: boolean) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.riseLevel = level;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float riseAt;\nuniform float riseLevel;")
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `#include <begin_vertex>
          float riseTurn = clamp((riseLevel * 1.45 - riseAt) / 0.42, 0.0, 1.0) - 1.0;
          float risen = riseTurn <= -1.0 ? 0.0 : 1.0 + 2.2 * riseTurn * riseTurn * riseTurn + 1.2 * riseTurn * riseTurn;
          ${
            whole
              ? "transformed *= risen;"
              : `// Squashed towards the ground, wherever on the building the part sits.
          float riseTall = length(instanceMatrix[1].xyz);
          transformed.y = transformed.y * risen + instanceMatrix[3].y * (risen - 1.0) / riseTall;
          if (risen <= 0.0) transformed = vec3(0.0);`
          }`,
        );
    };
    material.customProgramCacheKey = () => `rise-${whole}`;
    return material;
  }

  const kinds = [false, true].map((whole) => ({ skin: teach(base.clone(), whole), shadow: teach(new THREE.MeshDepthMaterial(), whole) }));

  return {
    /** `whole` grows in every direction, as a tree does. Otherwise only the height changes. */
    add(mesh: THREE.InstancedMesh, at: number[], whole = false) {
      const kind = kinds[whole ? 1 : 0]!;
      mesh.geometry.setAttribute("riseAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 1));
      mesh.material = kind.skin;
      mesh.customDepthMaterial = kind.shadow;
    },
    to(n: number) {
      level.value = n;
    },
  };
}
