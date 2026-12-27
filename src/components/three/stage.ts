import type * as T3 from "three";

/** The camera and light every hero world stands in. Shared with scripts/hero-stills, so the still picture and the live 3D match. */
export function heroStage(THREE: typeof T3) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.6, 13);
  camera.lookAt(0, 0.2, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdbeafe, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 7, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe7b3, 0.9);
  rim.position.set(-6, 2, -4);
  scene.add(rim);
  const fit = (w: number, h: number) => {
    camera.aspect = w / h;
    // keep the whole world in frame on narrow boxes
    camera.position.z = w / h < 0.9 ? 13.5 : 11.6;
    camera.updateProjectionMatrix();
  };
  return { scene, camera, fit };
}

/** Flat shapes (stars, sparkles) sway instead of spinning all the way round: edge-on they turned into plain bars. */
export const swayAt = (t: number, speed: number) => Math.sin(t * speed * 1.4) * 0.75;
