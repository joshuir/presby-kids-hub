"use client";

import { useEffect, useRef, useState } from "react";
import type * as T3 from "three";
import { fxOn, motionLevel } from "./MotionDirector";
import { useSettings } from "@/lib/site";
import { cn } from "@/lib/cn";

/**
 * A soft Three.js layer for hero sections: a handful of floating stars, bubbles and rings in the
 * site's colours that drift, turn slowly and lean towards the pointer.
 *  - loaded only after the page is idle (never delays the first paint)
 *  - paused when off screen or the tab is hidden; fewer shapes on phones; pixel ratio capped
 *  - off for "reduce motion", when animations are off, or when CMS → Site settings → 3D shapes = no
 * `avoid` keeps a clear area for the words ("center" or "left").
 */
/** Which shapes each motif uses (0 star, 1 bubble, 2 ring, 3 heart), in rotation. */
const MOTIFS: Record<string, number[]> = {
  mixed: [0, 1, 2, 3],
  stars: [0, 0, 1, 0, 2],
  hearts: [3, 1, 3, 0, 3],
  bubbles: [1, 2, 1, 1, 0],
  rings: [2, 0, 2, 1],
};

export function HeroScene({ avoid = "center", className, density = 1, motif = "mixed", accent }: { avoid?: "center" | "left" | "none"; className?: string; density?: number; /** shape mix (see MOTIFS) */ motif?: string; /** CSS colour variable that leads the palette, e.g. --color-coral */ accent?: string }) {
  const s = useSettings();
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const enabled = fxOn(s, "fx3d");

  useEffect(() => {
    const el = host.current;
    if (!el || !enabled) return;
    // hidden by CSS at this size (e.g. plain heroes on phones): don't start WebGL at all
    if (getComputedStyle(el).display === "none") return;
    if (motionLevel(s.animationLevel) !== "full") return;
    // no 3D for visitors saving data; the flat disc and stickers carry the hero on their own
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let disposed = false;
    let cleanup = () => {};
    const start = async () => {
      const THREE = await import("three");
      if (disposed || !host.current) return;
      const small = window.matchMedia("(max-width: 767px)").matches;
      const stacked = window.matchMedia("(max-width: 1023px)").matches;
      let renderer: T3.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: leave the hero without the 3D layer
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
      el.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, (el.clientWidth || 1) / (el.clientHeight || 1), 0.1, 100);
      camera.position.set(0, 0, 14);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xdbeafe, 2.2));
      const sun = new THREE.DirectionalLight(0xffffff, 1.6);
      sun.position.set(4, 6, 8);
      scene.add(sun);

      const css = getComputedStyle(document.documentElement);
      const col = (v: string, d: string) => new THREE.Color((css.getPropertyValue(v).trim() || d) as T3.ColorRepresentation);
      const base = [col("--color-blueBrand-500", "#3B82F6"), col("--color-sun", "#FFC53D"), col("--color-coral", "#FF7A59"), col("--color-mint", "#22C55E"), col("--color-blueBrand-300", "#93C5FD")];
      // the page's accent leads: every other shape is the accent colour
      const lead = accent ? col(accent, "#3B82F6") : null;
      const palette = lead ? base.flatMap((c) => [lead, c]) : base;
      const order = MOTIFS[motif] ?? MOTIFS.mixed;

      // a chunky five-point star
      const star = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.42 : 1;
        const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
        if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const heart = new THREE.Shape();
      heart.moveTo(0, -0.9);
      heart.bezierCurveTo(-1.3, -0.1, -1.0, 0.95, 0, 0.45);
      heart.bezierCurveTo(1.0, 0.95, 1.3, -0.1, 0, -0.9);
      const geos = [
        new THREE.ExtrudeGeometry(star, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 3 }).center(),
        new THREE.IcosahedronGeometry(0.75, 3),
        new THREE.TorusGeometry(0.6, 0.24, 18, 42),
        new THREE.ExtrudeGeometry(heart, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 3 }).center(),
      ];
      const count = Math.round((small ? 5 : 11) * density);
      const items: { m: T3.Mesh; base: T3.Vector3; spin: T3.Vector3; phase: number; amp: number }[] = [];
      const aspect = (el.clientWidth || 1) / (el.clientHeight || 1);
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // is this spot (in screen terms, -1..1) clear of the words?
      const clear = (nx: number, ny: number) => {
        if (avoid === "none") return true;
        // phones and tablets stack the words above the art, so shapes stay low (around the photos)
        if (stacked) return ny < -0.5 || (avoid === "left" && Math.abs(nx) > 0.9 && ny < 0.2);
        // the top band holds the breadcrumb (top-left), so shapes only use it on the right
        if (avoid === "center") return Math.abs(nx) > 0.58 || ny < -0.86 || (ny > 0.86 && nx > 0.1);
        return nx > 0.12 || ny < -0.86; // "left": words (and breadcrumb) on the left half
      };
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.45, metalness: 0.05 });
        const m = new THREE.Mesh(geos[order[i % order.length]], mat);
        let nx = 0.9;
        let ny = 0.9;
        for (let k = 0; k < 40; k++) {
          nx = Math.random() * 1.9 - 0.95;
          ny = Math.random() * 1.9 - 0.95;
          if (clear(nx, ny)) break;
        }
        const z = -Math.random() * 4;
        const halfH = (camera.position.z - z) * tanHalf;
        m.position.set(nx * halfH * aspect, ny * halfH, z);
        const sc = (small ? 0.35 : 0.4) + Math.random() * 0.4;
        m.scale.setScalar(sc);
        m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        scene.add(m);
        items.push({ m, base: m.position.clone(), spin: new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3), phase: Math.random() * 6, amp: 0.12 + Math.random() * 0.22 });
      }

      const size = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      size();
      const ro = new ResizeObserver(size);
      ro.observe(el);

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const onMove = (e: PointerEvent) => {
        pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      if (window.matchMedia("(pointer: fine)").matches) window.addEventListener("pointermove", onMove, { passive: true });

      let visible = true;
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) loop();
      });
      io.observe(el);
      const clock = new THREE.Clock();
      let raf = 0;
      const loop = () => {
        cancelAnimationFrame(raf);
        if (!visible || document.hidden || disposed) return;
        const t = clock.getElapsedTime();
        const dt = Math.min(clock.getDelta(), 0.05);
        pointer.x += (pointer.tx - pointer.x) * 0.04;
        pointer.y += (pointer.ty - pointer.y) * 0.04;
        camera.position.x = pointer.x * 0.6;
        camera.position.y = -pointer.y * 0.4;
        camera.lookAt(0, 0, -2);
        for (const it of items) {
          it.m.rotation.x += it.spin.x * 0.016;
          it.m.rotation.y += it.spin.y * 0.016;
          it.m.rotation.z += it.spin.z * 0.016;
          it.m.position.y = it.base.y + Math.sin(t * 0.6 + it.phase) * it.amp;
          it.m.position.x = it.base.x + Math.cos(t * 0.4 + it.phase) * it.amp * 0.5;
        }
        void dt;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
      };
      const onVis = () => !document.hidden && loop();
      document.addEventListener("visibilitychange", onVis);
      loop();
      setReady(true);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("visibilitychange", onVis);
        items.forEach((it) => (it.m.material as T3.Material).dispose());
        geos.forEach((g) => g.dispose());
        renderer.dispose();
        canvas.remove();
      };
    };
    // wait for the page to settle so the 3D layer never competes with the first paint
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const id = w.requestIdleCallback ? w.requestIdleCallback(() => void start(), { timeout: 1500 }) : window.setTimeout(() => void start(), 600);
    return () => {
      disposed = true;
      if (typeof w.cancelIdleCallback === "function" && typeof w.requestIdleCallback === "function") w.cancelIdleCallback(id);
      else window.clearTimeout(id);
      cleanup();
    };
  }, [enabled, s.animationLevel, avoid, density, motif, accent]);

  if (!enabled) return null;
  return <div ref={host} aria-hidden data-hero-3d className={cn("pointer-events-none absolute inset-0 transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0", className)} />;
}
