"use client";

import { useEffect, useRef, useState } from "react";
import type * as T3 from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Hand } from "lucide-react";
import { fxOn, motionLevel } from "@/components/motion/MotionDirector";
import { useSettings } from "@/lib/site";
import { cn } from "@/lib/cn";
import type { Built } from "./worlds";
import { heroStage, swayAt } from "./stage";
import { worldStill } from "./worldMap";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

/**
 * The 3D world in each page hero (see worlds.ts for the concepts).
 *  - Drag (mouse) or swipe sideways (touch) to spin it, with momentum; vertical swipes still scroll the page.
 *  - Tap an object and it bounces and spins (a single tap is the non-drag alternative, WCAG 2.5.7).
 *  - The world leans towards the mouse anywhere over the hero; a small "drag me" cue shows once, then hides.
 *  - Scrolling: the world turns, sinks and its pieces drift apart; fast scrolling makes it wobble.
 *  - Idle: objects bob and turn gently.
 *  - Loaded after the page is idle; paused off screen and on hidden tabs; context disposed on unmount.
 *  - The picture of the world (worldMap.ts) is on the page from the first paint. The live 3D fades in on top of it in the
 *    same pose once it is drawing, so there is never an empty hero: if the 3D file doesn't arrive, WebGL is missing, the
 *    phone takes the graphics context away, motion is off, Save-Data is on or the CMS says no 3D, the picture stays.
 */
export function HeroWorld({ world, className, label, hint = "pill", off = false, grab = true, phones = "3d", scale = 1 }: {
  world: string;
  /** CMS: this page's 3D world switched off */
  off?: boolean;
  /** CMS: visitors may pick up, move and drop pieces */
  grab?: boolean;
  /** CMS: "still" keeps phones on the still picture */
  phones?: "3d" | "still";
  /** CMS: world size */
  scale?: number;
  className?: string;
  label?: string;
  /** where the one-off "drag me" cue sits: pill = bottom centre, compact = bottom-left corner (busy heroes) */
  hint?: "pill" | "compact";
}) {
  const s = useSettings();
  const host = useRef<HTMLDivElement>(null);
  const [cue, setCue] = useState(true);
  const [state, setState] = useState<"off" | "loading" | "ready">("loading");
  const [caption, setCaption] = useState("");
  const enabled = fxOn(s, "fx3d") && !off;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const level = motionLevel(s.animationLevel);
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    // Three.js only on full motion (CLAUDE.md): reduced motion and "off" keep the still picture
    const phoneStill = phones === "still" && window.matchMedia("(max-width: 767px)").matches;
    if (!enabled || level !== "full" || saveData || phoneStill) {
      setState("off");
      return;
    }
    setState("loading");
    const still = level !== "full"; // reduced motion: only visitor-driven movement
    let disposed = false;
    let cleanup = () => {};

    // fetch the 3D code straight away; only building the scene waits for an idle moment
    const mods = Promise.all([import("three"), import("./worlds")]);
    const start = async () => {
      const [THREE, { buildWorld }] = await mods;
      if (disposed || !host.current) return;
      const small = window.matchMedia("(max-width: 767px)").matches;
      let renderer: T3.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch {
        setState("off");
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.4 : 1.75));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      // starts transparent and fades in once its first frame is drawn (no pop, no blank canvas)
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab;outline:none;opacity:0;transition:opacity .7s cubic-bezier(.23,1,.32,1)";
      el.appendChild(canvas);

      const { scene, camera, fit } = heroStage(THREE);

      let built: Built;
      try {
        built = buildWorld(world, { THREE, small });
      } catch {
        renderer.dispose();
        canvas.remove();
        setState("off");
        return;
      }
      const { root, parts, tick } = built;
      if (built.ready) {
        await built.ready;
        if (disposed) {
          renderer.dispose();
          canvas.remove();
          return;
        }
      }
      setCaption(built.caption);
      const holder = new THREE.Group(); // visitor rotation
      holder.add(root);
      scene.add(holder);
      parts.forEach((p) => p.traverse((o) => (o.userData.part = p)));

      const resize = () => {
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        fit(w, h);
      };
      resize();
      // redraw in the same frame as the resize: setSize clears the canvas, and an empty frame reads as a flash
      const ro = new ResizeObserver(() => {
        resize();
        renderer.render(scene, camera);
      });
      ro.observe(el);

      let raf = 0;
      let visible = true;
      let idleFrames = 0;
      const clock = new THREE.Clock();
      let kick = () => {};

      // ---- interaction: drag to spin (with momentum), tap to bounce
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let dragging = false;
      let lastX = 0, lastY = 0, startX = 0, startY = 0, moved = 0;
      let velY = 0, velX = 0;
      let targetX = 0; // tilt
      let touchAxis: "" | "x" | "y" = "";
      let interacted = false;
      const touched = () => {
        if (interacted) return;
        interacted = true;
        setCue(false);
      };
      const bounce = (p: T3.Object3D) => {
        gsap.killTweensOf(p.scale);
        gsap.killTweensOf(p.rotation);
        const s0 = p.userData.s0 ?? (p.userData.s0 = p.scale.x);
        gsap.fromTo(p.scale, { x: s0 * 1.18, y: s0 * 0.82, z: s0 * 1.18 }, { x: s0, y: s0, z: s0, duration: 0.9, ease: "elastic.out(1, 0.35)" });
        if (p.userData.sway) {
          // swaying pieces take their turn on top of the sway
          const turn = (p.userData.turn ??= { v: 0 });
          gsap.fromTo(turn, { v: 0 }, { v: Math.PI * 2, duration: 1.1, ease: "power3.out", onComplete: () => { turn.v = 0; } });
        } else gsap.to(p.rotation, { y: p.rotation.y + Math.PI * 2, duration: 1.1, ease: "power3.out" });
        kick();
      };
      const pick = (cx: number, cy: number) => {
        const r = canvas.getBoundingClientRect();
        ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(parts, true)[0];
        return hit ? (hit.object.userData.part as T3.Object3D) : null;
      };
      // ---- pick up, move and drop a piece: it follows the pointer on a plane facing the camera
      const plane = new THREE.Plane();
      const hitP = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      let held: T3.Object3D | null = null;
      let heldStart = new THREE.Vector3(); // local point under the pointer when picked
      let offStart = new THREE.Vector3();
      let lastTouch = 0; // time of the last pick-up/move, pieces drift home a while later
      const offOf = (p: T3.Object3D): T3.Vector3 => (p.userData.off ??= new THREE.Vector3());
      const pointerLocal = (p: T3.Object3D, cx: number, cy: number) => {
        const r = canvas.getBoundingClientRect();
        ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (!ray.ray.intersectPlane(plane, hitP)) return null;
        return p.parent!.worldToLocal(hitP.clone());
      };
      const grabPiece = (p: T3.Object3D, cx: number, cy: number) => {
        const wp = p.getWorldPosition(new THREE.Vector3());
        camera.getWorldDirection(camDir);
        plane.setFromNormalAndCoplanarPoint(camDir, wp);
        const lp = pointerLocal(p, cx, cy);
        if (!lp) return false;
        held = p;
        heldStart = lp;
        offStart = offOf(p).clone();
        const s0 = p.userData.s0 ?? (p.userData.s0 = p.scale.x);
        gsap.killTweensOf(p.scale);
        gsap.killTweensOf(offOf(p));
        gsap.to(p.scale, { x: s0 * 1.14, y: s0 * 1.14, z: s0 * 1.14, duration: 0.25, ease: "back.out(2)", onUpdate: kick });
        canvas.style.cursor = "grabbing";
        lastTouch = performance.now();
        return true;
      };
      const dropPiece = () => {
        const p = held;
        if (!p) return;
        held = null;
        const s0 = p.userData.s0 ?? 1;
        // land with a squash and a little bounce
        gsap.fromTo(p.scale, { x: s0 * 1.2, y: s0 * 0.78, z: s0 * 1.2 }, { x: s0, y: s0, z: s0, duration: 0.8, ease: "elastic.out(1, 0.35)", onUpdate: kick });
        const o = offOf(p);
        gsap.fromTo(o, { y: o.y + 0.35 }, { y: o.y, duration: 0.55, ease: "bounce.out", onUpdate: kick });
        lastTouch = performance.now();
      };
      let pressed: T3.Object3D | null = null; // a piece under the finger, picked up once a sideways drag starts
      const down = (e: PointerEvent) => {
        touched();
        pressed = grab ? pick(e.clientX, e.clientY) : null;
        if (pressed && e.pointerType === "mouse") {
          canvas.setPointerCapture(e.pointerId);
          grabPiece(pressed, e.clientX, e.clientY);
        }
        dragging = true;
        touchAxis = "";
        lastX = startX = e.clientX;
        lastY = startY = e.clientY;
        moved = 0;
        if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = "grabbing";
        kick();
      };
      const hero = (el.closest("section, header") ?? el) as HTMLElement;
      let leanY = 0, leanX = 0; // the world leans towards the mouse while it moves over the hero
      const move = (e: PointerEvent) => {
        if (!dragging) {
          if (e.pointerType !== "mouse") return;
          const hr = hero.getBoundingClientRect();
          if (e.clientY >= hr.top && e.clientY <= hr.bottom) {
            leanY = ((e.clientX - hr.left) / hr.width - 0.5) * 0.7;
            leanX = ((e.clientY - hr.top) / hr.height - 0.5) * 0.35;
            kick();
          }
          const r = canvas.getBoundingClientRect();
          if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) canvas.style.cursor = pick(e.clientX, e.clientY) ? "pointer" : "grab";
          return;
        }
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        moved += Math.abs(dx) + Math.abs(dy);
        if (e.pointerType !== "mouse" && !touchAxis && moved > 6) touchAxis = Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY) ? "x" : "y";
        if (e.pointerType !== "mouse" && touchAxis !== "x") return; // vertical swipe = scroll the page
        if (pressed && !held && e.pointerType !== "mouse") grabPiece(pressed, e.clientX, e.clientY);
        if (held) {
          const lp = pointerLocal(held, e.clientX, e.clientY);
          if (lp) {
            const o = offOf(held);
            o.copy(offStart).add(lp.sub(heldStart));
            // keep it near the world (no throwing pieces off screen)
            o.clampLength(0, 3.2);
          }
          lastX = e.clientX;
          lastY = e.clientY;
          lastTouch = performance.now();
          kick();
          return;
        }
        velY = dx * 0.012;
        holder.rotation.y += velY;
        if (e.pointerType === "mouse") {
          velX = dy * 0.006;
          targetX = Math.max(-0.45, Math.min(0.45, targetX + velX));
        }
        lastX = e.clientX;
        lastY = e.clientY;
        kick();
      };
      const up = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        canvas.style.cursor = "grab";
        const wasHeld = held;
        if (held) dropPiece();
        pressed = null;
        if (moved < 8) {
          const p = pick(e.clientX, e.clientY);
          if (p) {
            // a tap on a piece that had just been lifted: put it down where it was first
            if (wasHeld) gsap.to(offOf(p), { x: offStart.x, y: offStart.y, z: offStart.z, duration: 0.01 });
            bounce(p);
          }
        }
      };
      canvas.addEventListener("pointerdown", down);
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      // ---- scroll: the world turns, sinks and drifts apart as the hero leaves; fast scrolling wobbles it
      let scrollP = 0;
      let wobble = 0;
      const base = parts.map((p) => p.position.clone());
      const st = ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        onUpdate: (self) => {
          scrollP = self.progress;
          wobble = Math.max(-0.35, Math.min(0.35, wobble + self.getVelocity() * 0.00012));
          kick();
        },
      });
      const cueTimer = window.setTimeout(touched, 6500);

      // it opens in the pose of the still picture and wakes up from there
      root.scale.setScalar(scale);

      // ---- render loop (runs only while visible and something moves)
      let awake = false;
      let lost = false;
      const frame = () => {
        raf = 0;
        if (lost) return;
        const t = awake ? clock.getElapsedTime() : 0;
        if (!dragging) {
          holder.rotation.y += velY;
          velY *= 0.94;
          if (Math.abs(velY) < 0.0004) velY = 0;
        }
        holder.rotation.x += (targetX + leanX + scrollP * 0.25 - holder.rotation.x) * 0.08;
        wobble *= 0.9;
        root.rotation.y += (scrollP * 0.9 + leanY + (still ? 0 : Math.sin(t * 0.25) * 0.18) - root.rotation.y) * 0.1;
        root.rotation.z = Math.sin(t * 9) * wobble * 0.25;
        root.position.y = -scrollP * 1.4;
        // the pieces drift apart a little as the hero scrolls away
        // pieces a visitor moved drift home after a quiet while, so the picture stays composed
        const homeward = !held && performance.now() - lastTouch > 9000;
        parts.forEach((p, i) => {
          const b = base[i];
          const o = p.userData.off as T3.Vector3 | undefined;
          if (o && homeward && o.lengthSq() > 1e-5) o.multiplyScalar(0.94);
          if (p.userData.float) return; // floating pieces keep their own bob (handled below)
          p.position.set(b.x * (1 + scrollP * 0.35) + (o?.x ?? 0), b.y + scrollP * 0.4 * Math.sign(b.y || 1) + (o?.y ?? 0), b.z + scrollP * 0.6 + (o?.z ?? 0));
        });
        if (!still) {
          root.traverse((o) => {
            const f = o.userData.float;
            if (f) {
              const off = o.userData.off as T3.Vector3 | undefined;
              if (off) {
                o.userData.fx ??= o.position.x;
                o.userData.fz ??= o.position.z;
                o.position.x = o.userData.fx + off.x;
                o.position.z = o.userData.fz + off.z;
              }
              o.position.y = f.y + (off?.y ?? 0) + Math.sin(t * f.speed + f.phase) * f.amp;
            }
            if (o.userData.sway) o.rotation.y = swayAt(t, o.userData.sway) + (o.userData.turn?.v ?? 0);
          });
          tick?.(t);
        }
        renderer.render(scene, camera);
        const busy = !still || dragging || held !== null || Math.abs(velY) > 0 || gsap.isTweening(root.scale);
        idleFrames = busy ? 0 : idleFrames + 1;
        if (visible && document.visibilityState === "visible" && idleFrames < 30) raf = requestAnimationFrame(frame);
      };
      kick = () => {
        idleFrames = 0;
        if (!raf && visible) raf = requestAnimationFrame(frame);
      };
      const io = new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        if (visible) kick();
      });
      io.observe(el);
      const vis = () => document.visibilityState === "visible" && kick();
      document.addEventListener("visibilitychange", vis);
      kick();
      const show = () => {
        if (disposed || lost) return;
        canvas.style.opacity = "1";
        setState("ready");
        window.setTimeout(() => {
          clock.start();
          awake = true;
          kick();
        }, 350);
      };
      requestAnimationFrame(() => requestAnimationFrame(show));
      // phones take the graphics away when memory is short or many tabs are open: back to the picture until it returns
      const onLost = (e: Event) => {
        e.preventDefault();
        lost = true;
        cancelAnimationFrame(raf);
        raf = 0;
        canvas.style.transition = "none";
        canvas.style.opacity = "0";
        setState("off");
      };
      const onBack = () => {
        lost = false;
        canvas.style.transition = "opacity .7s cubic-bezier(.23,1,.32,1)";
        kick();
        requestAnimationFrame(() => requestAnimationFrame(show));
      };
      canvas.addEventListener("webglcontextlost", onLost);
      canvas.addEventListener("webglcontextrestored", onBack);

      cleanup = () => {
        clearTimeout(cueTimer);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onBack);
        cancelAnimationFrame(raf);
        st.kill();
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", vis);
        canvas.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        gsap.killTweensOf(root.scale);
        scene.traverse((o) => {
          const m = o as T3.Mesh;
          m.geometry?.dispose?.();
          const mm = m.material as T3.Material | T3.Material[] | undefined;
          (Array.isArray(mm) ? mm : mm ? [mm] : []).forEach((x) => {
            (x as T3.MeshBasicMaterial).map?.dispose();
            x.dispose();
          });
        });
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const id = ric ? ric(() => start().catch(() => !disposed && setState("off")), { timeout: 600 }) : window.setTimeout(() => start().catch(() => !disposed && setState("off")), 200);
    return () => {
      disposed = true;
      (window as Window & { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(id as number);
      clearTimeout(id as number);
      cleanup();
    };
  }, [world, enabled, s.animationLevel, grab, phones, scale]);

  return (
    <div className={cn("relative", className)}>
      {/* the world's own picture, from the first paint; it steps aside only once the live world is drawn over it */}
      <picture>
        <source media="(max-width: 767px)" srcSet={worldStill(world, true)} />
        <img src={worldStill(world)} alt="" width={1000} height={1000} fetchPriority="high" decoding="async" draggable={false} data-world-state={state} className="hw-still pointer-events-none absolute inset-0 h-full w-full select-none object-contain" style={{ scale: scale === 1 ? undefined : String(scale) }} />
      </picture>
      <div ref={host} data-hero-world={world} className="absolute inset-0" role="img" aria-label={label || caption || "A playful 3D picture"} />
      {state === "ready" ? (
        <div
          aria-hidden
          className={cn(
            "hero-cue pointer-events-none absolute bottom-2 flex transition-all duration-500",
            hint === "compact" ? "left-2" : "inset-x-0 justify-center",
            cue ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
          )}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-ink shadow-soft ring-1 ring-ink/10 backdrop-blur">
            <Hand className="hero-cue-hand h-3.5 w-3.5" /> Drag or tap me
          </span>
        </div>
      ) : null}
    </div>
  );
}
