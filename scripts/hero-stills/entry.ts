import * as THREE from "three";
import { buildWorld } from "@/components/three/worlds";
import { heroStage } from "@/components/three/stage";

/** draws a hero world in its opening pose (t = 0), exactly as HeroWorld shows it before it wakes up */
(window as unknown as { still: unknown }).still = async (page: string, size: number, small: boolean) => {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setPixelRatio(1);
  r.setSize(size, size, false);
  const { scene, camera, fit } = heroStage(THREE);
  fit(size, size);
  const w = buildWorld(page, { THREE, small });
  await w.ready;
  scene.add(w.root);
  w.root.traverse((o) => {
    const f = o.userData.float;
    if (f) o.position.y = f.y + Math.sin(f.phase) * f.amp;
  });
  w.tick?.(0);
  r.render(scene, camera);
  const url = r.domElement.toDataURL("image/webp", 0.9);
  r.dispose();
  r.forceContextLoss();
  return url;
};
