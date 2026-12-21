import type * as T3 from "three";

/**
 * One WebGL renderer for every 3D mascot on the page. Browsers allow only a handful of WebGL contexts, and a
 * mascot picker or leaderboard shows many mascots at once, so each mascot ("tile") keeps its own scene and a plain
 * 2D canvas; this stage renders the tiles one after another into a shared, hidden WebGL canvas and copies each
 * picture into its tile's canvas.
 *
 * Tiles off-screen or on a hidden tab are skipped. Each tile asks for a frame rate (busy = 60, idle = 30,
 * small grid tiles = 20) so a page of mascots stays light on phones.
 */

export type Tile = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  scene: T3.Scene;
  camera: T3.PerspectiveCamera;
  visible: boolean;
  fps: number;
  last: number;
  tick: (t: number, dt: number) => void;
  onFirstFrame?: () => void;
  drawn: boolean;
};

let THREE: typeof T3 | null = null;
let renderer: T3.WebGLRenderer | null = null;
let failed = false;
let raf = 0;
let size = { w: 0, h: 0 };
const tiles = new Set<Tile>();
const lostListeners = new Set<() => void>();

export async function loadThree() {
  if (!THREE) THREE = await import("three");
  return THREE;
}

export function canUseWebGL() {
  if (failed) return false;
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function ensureRenderer() {
  if (renderer || failed || !THREE) return renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: false });
    renderer.setPixelRatio(1); // tiles pass device pixels themselves
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      failed = true;
      stop();
      lostListeners.forEach((f) => f());
    });
  } catch {
    failed = true;
    renderer = null;
  }
  return renderer;
}

function grow(w: number, h: number) {
  if (!renderer) return;
  if (w <= size.w && h <= size.h) return;
  size = { w: Math.max(w, size.w), h: Math.max(h, size.h) };
  renderer.setSize(size.w, size.h, false);
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (document.hidden || !renderer) return;
  for (const t of tiles) {
    if (!t.visible) continue;
    const gap = 1000 / t.fps;
    if (t.drawn && now - t.last < gap - 2) continue;
    const dt = t.last ? Math.min(0.1, (now - t.last) / 1000) : 1 / 60;
    t.last = now;
    t.tick(now / 1000, dt);
    const w = t.canvas.width, h = t.canvas.height;
    if (!w || !h) continue;
    grow(w, h);
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(t.scene, t.camera);
    t.ctx.clearRect(0, 0, w, h);
    // WebGL's origin is bottom-left: the tile's picture is the bottom-left w×h corner of the shared canvas
    t.ctx.drawImage(renderer.domElement, 0, size.h - h, w, h, 0, 0, w, h);
    if (!t.drawn) {
      t.drawn = true;
      t.onFirstFrame?.();
    }
  }
}

function start() {
  if (!raf && typeof window !== "undefined") raf = requestAnimationFrame(frame);
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
}

export function addTile(t: Tile) {
  if (!ensureRenderer()) return false;
  tiles.add(t);
  start();
  return true;
}

export function removeTile(t: Tile) {
  tiles.delete(t);
  if (!tiles.size) {
    stop();
    // let the GPU go when no mascot is on the page any more
    setTimeout(() => {
      if (tiles.size || !renderer) return;
      renderer.dispose();
      renderer.forceContextLoss();
      renderer = null;
      size = { w: 0, h: 0 };
    }, 4000);
  }
}

/** Called if the GPU drops the context: tiles fall back to their 2D drawing. */
export function onStageLost(f: () => void) {
  lostListeners.add(f);
  return () => lostListeners.delete(f);
}

export const stageFailed = () => failed;
