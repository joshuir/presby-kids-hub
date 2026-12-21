"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type * as T3 from "three";
import type { Rig, Kind } from "./build";
import { addTile, canUseWebGL, loadThree, onStageLost, removeTile, type Tile } from "./stage";
import { cn } from "@/lib/cn";

export type Mood3D = "idle" | "happy" | "sad" | "cheer" | "think" | "wave";
export type Outfit3D = { hat?: string; face?: string; neck?: string; hand?: string };
export type Mascot3DSettings = {
  /** "lively" (default) | "calm": how much the mascot moves on its own */
  motion?: "lively" | "calm";
  /** visitors may pick it up and drop it, and spin it by dragging around it */
  drag?: boolean;
  /** 0.6–1.4 */
  scale?: number;
  /** "auto" | "high" | "low" — rendering sharpness */
  quality?: "auto" | "high" | "low";
};

type Props = {
  kind: Kind;
  color: string;
  accent?: string;
  accessory?: string;
  outfit?: Outfit3D;
  mood?: Mood3D;
  size: number;
  /** big mascots: pick up / drop / rotate / tap reactions. Small tiles only react to hover and tap. */
  interactive?: boolean;
  /** a custom .glb/.gltf from the CMS replaces the built-in model */
  model?: string;
  settings?: Mascot3DSettings;
  label?: string;
  /** drawn until the 3D picture is ready (and kept if 3D can't run) */
  fallback: ReactNode;
  className?: string;
};

type Gsap = typeof import("gsap").gsap;

/**
 * A live 3D mascot. Loads three + gsap lazily, builds the character, registers it as a tile on the shared stage and
 * fades in over the 2D drawing once its first frame is ready (no picture swap if 3D can't run: the drawing stays).
 */
export function Mascot3D({ kind, color, accent, accessory = "none", outfit, mood = "idle", size, interactive, model, settings, label, fallback, className }: Props) {
  const host = useRef<HTMLSpanElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [dead, setDead] = useState(false);
  const api = useRef<{ mood: (m: Mood3D) => void; react: () => void; reset: () => void; spin: (d: number) => void } | null>(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const outfitKey = JSON.stringify(outfit ?? {});

  useEffect(() => {
    const el = host.current;
    const canvas = cv.current;
    if (!el || !canvas) return;
    if (!canUseWebGL()) {
      setDead(true);
      return;
    }
    let alive = true;
    let cleanup = () => {};

    (async () => {
      const [THREE, gmod, build] = await Promise.all([loadThree(), import("gsap"), import("./build")]);
      if (!alive) return;
      const gsap: Gsap = gmod.gsap;
      const calm = settings?.motion === "calm";
      const q = settings?.quality ?? "auto";
      const dpr = Math.min(window.devicePixelRatio || 1, q === "high" ? 2.5 : q === "low" ? 1 : size < 90 ? 1.5 : 2);
      const px = Math.round(size * dpr);
      canvas.width = px;
      canvas.height = px;
      const ctx = canvas.getContext("2d");
      if (!ctx) return setDead(true);

      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd8e2ff, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.9);
      sun.position.set(2.5, 4, 5);
      scene.add(sun);
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);

      // ---- the character: built-in rig, or a model file from the CMS ----
      let rig: Rig | null = null;
      let custom: { root: T3.Object3D; mixer?: T3.AnimationMixer; clips: T3.AnimationClip[] } | null = null;
      const stageRoot = new THREE.Group();
      scene.add(stageRoot);
      let height = 2.4;
      if (model) {
        try {
          const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
          const gltf = await new GLTFLoader().loadAsync(model);
          if (!alive) return;
          const obj = gltf.scene;
          const box = new THREE.Box3().setFromObject(obj);
          const s = 2.2 / Math.max(0.001, box.max.y - box.min.y);
          obj.scale.setScalar(s);
          const box2 = new THREE.Box3().setFromObject(obj);
          obj.position.y -= box2.min.y;
          obj.position.x -= (box2.min.x + box2.max.x) / 2;
          obj.position.z -= (box2.min.z + box2.max.z) / 2;
          const wrap = new THREE.Group();
          wrap.add(obj);
          stageRoot.add(wrap);
          custom = { root: wrap, clips: gltf.animations, mixer: gltf.animations.length ? new THREE.AnimationMixer(obj) : undefined };
          height = 2.2;
        } catch {
          // a broken or blocked file: fall back to the built-in mascot
        }
      }
      if (!custom) {
        rig = build.buildMascot(THREE, kind, { color, accent, small: size < 90 });
        stageRoot.add(rig.root);
        height = rig.height;
      }
      const root = custom?.root ?? rig!.root;
      const scl = Math.max(0.6, Math.min(1.4, settings?.scale ?? 1));
      root.scale.setScalar(scl);

      // ---- outfit and accessory ----
      const extras: T3.Object3D[] = [];
      if (rig) {
        const o = JSON.parse(outfitKey) as Outfit3D;
        const add = (parent: T3.Object3D, e: string | undefined, sz: number, y = 0, z = 0) => {
          if (!e) return;
          const sp = build.emojiSprite(THREE, e, sz);
          sp.position.set(0, y, z);
          parent.add(sp);
          extras.push(sp);
        };
        add(rig.anchors.top, o.hat, 0.62, 0.18);
        add(rig.anchors.face, o.face, 0.5, 0, 0.05);
        add(rig.anchors.neck, o.neck, 0.34, 0, 0.05);
        add(rig.handR, o.hand, 0.42, -0.1, 0.12);
        if (accessory && accessory !== "none" && !o.hat) {
          const a = build.accessoryMesh(THREE, accessory);
          (accessory === "bow" ? rig.anchors.top : rig.anchors.top).add(a);
          extras.push(a);
        }
      }

      // ---- framing: the whole character fits with room to move ----
      // measured from the model itself, so wide swimmers and tall giraffes both fit
      const box = new THREE.Box3().setFromObject(root);
      const bw = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      const bh = box.max.y - Math.min(0, box.min.y);
      const cy = (box.max.y + Math.min(0, box.min.y)) / 2;
      const frame = () => {
        const h = Math.max(height * scl * 0.85, bh, bw * 1.08);
        const dist = (h * (interactive ? 1.32 : size < 90 ? 1.12 : 1.22)) / 2 / Math.tan(((camera.fov / 2) * Math.PI) / 180);
        camera.position.set(0, cy + h * 0.04, dist);
        camera.lookAt(0, cy - h * 0.02, 0);
        camera.updateProjectionMatrix();
      };
      frame();
      const halfW = Math.tan(((camera.fov / 2) * Math.PI) / 180) * camera.position.z;

      // ---- shared state ----
      const look = { x: 0, y: 0, tx: 0, ty: 0 };
      const st = {
        blinkAt: 1 + Math.random() * 3,
        blink: 0,
        spin: 0.32, // a friendly three-quarter view
        spinV: 0,
        spinHome: 0.32,
        idleSince: 0,
        dragging: false as false | "move" | "spin",
        lift: 0,
        twitchAt: 3 + Math.random() * 4,
      };
      root.rotation.y = st.spin;

      // ---- moods and reactions (GSAP on the `act` groups) ----
      const acts = (): T3.Object3D[] =>
        rig
          ? [rig.hips.act, rig.chest.act, rig.head.act, rig.armL.act, rig.armR.act, rig.foreL.act, rig.foreR.act, rig.legL.act, rig.legR.act, ...(rig.tail ? [rig.tail.act] : []), ...(rig.earL ? [rig.earL.act, rig.earR!.act] : [])]
          : [custom!.root];
      const settle = (d = 0.35) => {
        for (const a of acts()) {
          gsap.killTweensOf([a.position, a.rotation, a.scale]);
          gsap.to(a.position, { x: 0, y: 0, z: 0, duration: d, ease: "power2.out" });
          gsap.to(a.rotation, { x: 0, y: 0, z: 0, duration: d, ease: "power2.out" });
          gsap.to(a.scale, { x: 1, y: 1, z: 1, duration: d, ease: "power2.out" });
        }
      };
      const mouth = (m: "smile" | "open" | "sad" | "o") => {
        if (!rig) return;
        for (const k of ["smile", "open", "sad", "o"] as const) rig.mouths[k].visible = k === m;
      };
      const brows = (l: number, r: number, y = 0) => {
        if (!rig) return;
        gsap.to(rig.browL.rotation, { z: Math.PI / 2 + l, duration: 0.25 });
        gsap.to(rig.browR.rotation, { z: Math.PI / 2 - r, duration: 0.25 });
        gsap.to([rig.browL.position, rig.browR.position], { y: `+=${y}`, duration: 0.25, overwrite: false });
      };
      const browBaseY = rig ? rig.browL.position.y : 0;
      const resetBrows = () => {
        if (!rig) return;
        gsap.to(rig.browL.rotation, { z: Math.PI / 2, duration: 0.25 });
        gsap.to(rig.browR.rotation, { z: Math.PI / 2, duration: 0.25 });
        gsap.to([rig.browL.position, rig.browR.position], { y: browBaseY, duration: 0.25 });
      };
      const arm = (s: "L" | "R", z: number, x = 0, fore = 0, d = 0.35) => {
        if (!rig) return;
        const sh = s === "L" ? rig.armL.act : rig.armR.act;
        const fo = s === "L" ? rig.foreL.act : rig.foreR.act;
        const k = s === "L" ? -1 : 1;
        gsap.to(sh.rotation, { z: k * z, x, duration: d, ease: "back.out(1.6)" });
        gsap.to(fo.rotation, { z: k * fore, duration: d, ease: "power2.out" });
      };
      const playClip = (name: string) => {
        if (!custom?.mixer) return false;
        const c = custom.clips.find((x) => x.name.toLowerCase().includes(name)) ?? custom.clips[0];
        if (!c) return false;
        custom.mixer.stopAllAction();
        custom.mixer.clipAction(c).reset().play();
        return true;
      };
      const jump = (h = 0.45, n = 1) => {
        const target = rig ? rig.hips.act : custom!.root;
        const tl = gsap.timeline();
        for (let i = 0; i < n; i++) {
          tl.to(target.scale, { y: 0.86, x: 1.08, z: 1.08, duration: 0.1, ease: "power1.in" })
            .to(target.position, { y: h, duration: 0.26, ease: "power2.out" }, ">")
            .to(target.scale, { y: 1.08, x: 0.95, z: 0.95, duration: 0.18 }, "<")
            .to(target.position, { y: 0, duration: 0.24, ease: "power2.in" })
            .to(target.scale, { y: 0.9, x: 1.06, z: 1.06, duration: 0.08 })
            .to(target.scale, { y: 1, x: 1, z: 1, duration: 0.25, ease: "elastic.out(1,0.5)" });
        }
        return tl;
      };
      const applyMood = (m: Mood3D) => {
        settle(0.25);
        resetBrows();
        if (custom) {
          if (!playClip(m) && (m === "happy" || m === "cheer")) jump(0.4, m === "cheer" ? 2 : 1);
          return;
        }
        const r = rig!;
        if (m === "idle") {
          mouth("smile");
        } else if (m === "happy") {
          mouth("open");
          brows(-0.15, -0.15, 0.03);
          arm("L", 2.3, 0, 0.6);
          arm("R", 2.3, 0, 0.6);
          jump(0.42).then(() => (moodRef.current === "happy" ? (arm("L", 0.4), arm("R", 0.4)) : null));
          if (r.tail) gsap.fromTo(r.tail.act.rotation, { y: -0.5 }, { y: 0.5, duration: 0.15, repeat: 7, yoyo: true, ease: "sine.inOut" });
        } else if (m === "cheer") {
          mouth("open");
          brows(-0.2, -0.2, 0.04);
          arm("L", 2.7, 0, 0.3, 0.25);
          arm("R", 2.7, 0, 0.3, 0.25);
          gsap.fromTo([r.foreL.act.rotation, r.foreR.act.rotation], { z: -0.4 }, { z: 0.4, duration: 0.18, repeat: 9, yoyo: true });
          jump(0.5, 2);
          gsap.fromTo(r.hips.act.rotation, { y: 0 }, { y: Math.PI * 2, duration: 0.9, ease: "power2.inOut", delay: 0.1 });
        } else if (m === "sad") {
          mouth("sad");
          brows(0.35, 0.35, -0.02);
          gsap.to(r.head.act.rotation, { x: 0.28, z: 0.08, duration: 0.6, ease: "power2.out" });
          gsap.to(r.chest.act.rotation, { x: 0.12, duration: 0.6 });
          arm("L", -0.1, 0.2);
          arm("R", -0.1, 0.2);
          if (r.earL) gsap.to([r.earL.act.rotation, r.earR!.act.rotation], { x: 0.5, duration: 0.6 });
          if (r.tail) gsap.to(r.tail.act.rotation, { x: 0.6, duration: 0.6 });
        } else if (m === "think") {
          mouth("o");
          brows(-0.25, 0.15, 0.02);
          gsap.to(r.head.act.rotation, { z: -0.22, x: -0.12, duration: 0.5, ease: "power2.out" });
          // hand to chin
          arm("R", 1.0, -0.9, 1.9, 0.5);
        } else if (m === "wave") {
          mouth("smile");
          arm("R", 2.6, 0, 0, 0.3);
          gsap.fromTo(r.foreR.act.rotation, { z: -0.5 }, { z: 0.5, duration: 0.22, repeat: 7, yoyo: true, ease: "sine.inOut", delay: 0.3 });
          gsap.to(r.head.act.rotation, { z: 0.12, duration: 0.4 });
        }
      };
      const reactions = [
        () => jump(0.5),
        () => applyMood("wave"),
        () => {
          // a happy spin
          const tgt = rig ? rig.hips.act.rotation : custom!.root.rotation;
          gsap.fromTo(tgt, { y: 0 }, { y: Math.PI * 2, duration: 0.8, ease: "back.inOut(1.4)" });
          mouth("open");
          gsap.delayedCall(0.9, () => applyMood(moodRef.current));
        },
        () => {
          // giggle wobble
          if (!rig) return jump(0.3);
          mouth("open");
          gsap.fromTo(rig.chest.act.rotation, { z: -0.12 }, { z: 0.12, duration: 0.09, repeat: 7, yoyo: true, onComplete: () => applyMood(moodRef.current) });
        },
      ];
      let rI = 0;
      api.current = {
        mood: applyMood,
        react: () => {
          reactions[rI++ % reactions.length]();
          tile.fps = 60;
          st.idleSince = performance.now() / 1000;
        },
        reset: () => {
          gsap.to(root.position, { x: 0, y: 0, duration: 0.6, ease: "back.out(1.6)" });
          st.spinV = 0;
          gsap.to(st, { spin: st.spinHome, duration: 0.6 });
        },
        spin: (d: number) => {
          st.spinV += d;
          tile.fps = 60;
        },
      };

      // ---- every frame: breathing, blinking, looking, wagging, physics of spin/drop ----
      const baseFps = interactive ? 40 : size < 90 ? 20 : 30;
      const tick = (t: number, dt: number) => {
        if (custom?.mixer) custom.mixer.update(dt);
        // spin with inertia, back to the three-quarter view after a pause
        if (!st.dragging) {
          st.spin += st.spinV * dt;
          st.spinV *= Math.pow(0.04, dt);
          if (Math.abs(st.spinV) < 0.05 && t - st.idleSince > 2.5) st.spin += (st.spinHome - st.spin) * Math.min(1, dt * 2);
        }
        root.rotation.y = st.spin;
        look.x += (look.tx - look.x) * Math.min(1, dt * 6);
        look.y += (look.ty - look.y) * Math.min(1, dt * 6);
        if (rig) {
          const amp = calm ? 0.5 : 1;
          rig.chest.idle.scale.set(1 + Math.sin(t * 2.2) * 0.012 * amp, 1 + Math.sin(t * 2.2) * 0.025 * amp, 1);
          rig.hips.idle.position.y = st.lift + (st.lift ? Math.sin(t * 9) * 0.02 : Math.sin(t * 2.2) * 0.012 * amp);
          rig.head.idle.rotation.y = look.x * 0.45;
          rig.head.idle.rotation.x = -look.y * 0.25 + Math.sin(t * 1.3) * 0.02 * amp;
          for (const p of rig.pupils) p.position.set(look.x * 0.045, look.y * 0.04, p.position.z);
          // blink
          if (t > st.blinkAt) {
            st.blink = 0.16;
            st.blinkAt = t + 2 + Math.random() * 3.5;
          }
          st.blink = Math.max(0, st.blink - dt);
          const lid = st.blink > 0 ? Math.max(0.08, Math.abs(st.blink - 0.08) / 0.08) : 1;
          for (const e of rig.eyes) e.scale.y = lid;
          if (rig.tail) rig.tail.idle.rotation.y = Math.sin(t * (calm ? 2 : 3.2)) * 0.32 * amp;
          // the odd ear twitch
          if (rig.earL && t > st.twitchAt) {
            st.twitchAt = t + 3 + Math.random() * 5;
            const ear = Math.random() < 0.5 ? rig.earL : rig.earR!;
            gsap.fromTo(ear.idle.rotation, { z: 0 }, { z: (ear === rig.earL ? 0.3 : -0.3), duration: 0.08, yoyo: true, repeat: 3 });
          }
          rig.armL.idle.rotation.z = -Math.sin(t * 2.2) * 0.04 * amp;
          rig.armR.idle.rotation.z = Math.sin(t * 2.2) * 0.04 * amp;
          // dangling legs while held
          const swing = st.lift ? Math.sin(t * 8) * 0.35 : 0;
          rig.legL.idle.rotation.x = swing;
          rig.legR.idle.rotation.x = -swing;
          // bee wings buzz, joey bobs
          rig.root.traverse((o) => {
            if (o.userData.buzz) o.rotation.y = Math.sin(t * 60) * 0.5 * o.userData.buzz;
            if (o.userData.bob) o.position.y = 0.32 + Math.sin(t * 2.6) * 0.03;
          });
        } else if (custom) {
          custom.root.position.y = st.lift + Math.sin(t * 2.2) * 0.02;
        }
        // calm down the frame rate once nothing is happening
        if (!st.dragging && t - st.idleSince > 3 && tile.fps > baseFps) tile.fps = baseFps;
      };

      const tile: Tile = { canvas, ctx, scene, camera, visible: false, fps: baseFps, last: 0, drawn: false, tick, onFirstFrame: () => alive && setReady(true) };
      if (!addTile(tile)) return setDead(true);
      applyMood(moodRef.current);
      const offLost = onStageLost(() => alive && setDead(true));

      // only render while on screen
      const io = new IntersectionObserver(([e]) => (tile.visible = e.isIntersecting), { rootMargin: "120px" });
      io.observe(el);

      // follow the pointer anywhere on the page (eyes and head)
      const onMove = (e: PointerEvent) => {
        if (st.dragging) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.4);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 260);
        look.tx = (dx / d) * k;
        look.ty = (-dy / d) * k;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      // ---- gestures (big mascots): press the mascot to pick it up, press around it to spin it ----
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let down: { x: number; y: number; t: number; px: number; py: number; mode: "move" | "spin"; moved: boolean } | null = null;
      const toWorld = (cx: number, cy: number) => {
        const r = canvas.getBoundingClientRect();
        return { x: ((cx - r.left) / r.width - 0.5) * 2 * halfW, y: -((cy - r.top) / r.height - 0.5) * 2 * halfW };
      };
      const hitMascot = (cx: number, cy: number) => {
        const r = canvas.getBoundingClientRect();
        ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        return ray.intersectObject(root, true).length > 0;
      };
      const pd = (e: PointerEvent) => {
        if (!interactive || settings?.drag === false) {
          api.current?.react();
          return;
        }
        canvas.setPointerCapture(e.pointerId);
        const onBody = hitMascot(e.clientX, e.clientY);
        down = { x: e.clientX, y: e.clientY, t: performance.now(), px: root.position.x, py: root.position.y, mode: onBody ? "move" : "spin", moved: false };
        tile.fps = 60;
        st.idleSince = performance.now() / 1000;
      };
      const pm = (e: PointerEvent) => {
        if (!down) return;
        const dx = e.clientX - down.x;
        const dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) < 6) return;
        if (!down.moved) {
          down.moved = true;
          st.dragging = down.mode;
          if (down.mode === "move" && rig) {
            // picked up: arms up, surprised face, legs dangle
            mouth("o");
            arm("L", 2.4, 0, 0.3, 0.2);
            arm("R", 2.4, 0, 0.3, 0.2);
          }
        }
        if (down.mode === "spin") {
          const r = canvas.getBoundingClientRect();
          const v = (e.movementX || 0) / r.width;
          st.spin += v * 6;
          st.spinV = v * 6 * 60;
        } else {
          const a = toWorld(down.x, down.y);
          const b = toWorld(e.clientX, e.clientY);
          // stays inside its frame: a little room to each side, lifted no higher than its head can go
          const lim = halfW * 0.42;
          root.position.x = Math.max(-lim, Math.min(lim, down.px + (b.x - a.x)));
          st.lift = Math.max(0, Math.min(halfW * 0.22, down.py + (b.y - a.y) + 0.2));
          // lean in the direction of travel
          root.rotation.z = Math.max(-0.4, Math.min(0.4, -(e.movementX || 0) * 0.02));
        }
        st.idleSince = performance.now() / 1000;
      };
      const pu = (e: PointerEvent) => {
        if (!down) return;
        const wasMove = down.moved && down.mode === "move";
        const tap = !down.moved && performance.now() - down.t < 500;
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch {}
        down = null;
        st.dragging = false;
        if (wasMove) {
          // drop: fall with a bounce, squash on landing, then a little happy hop
          const from = { v: st.lift };
          gsap.to(from, { v: 0, duration: 0.55, ease: "bounce.out", onUpdate: () => { st.lift = from.v; } });
          gsap.to(root.rotation, { z: 0, duration: 0.5, ease: "elastic.out(1,0.4)" });
          gsap.delayedCall(0.5, () => applyMood(moodRef.current === "idle" ? "happy" : moodRef.current));
          gsap.delayedCall(1.8, () => applyMood(moodRef.current));
          // wander back to the middle after a quiet moment
          gsap.to(root.position, { x: 0, duration: 1.2, ease: "power2.inOut", delay: 4 });
        } else if (tap) api.current?.react();
        st.idleSince = performance.now() / 1000;
      };
      const dbl = () => api.current?.reset();
      canvas.addEventListener("pointerdown", pd);
      canvas.addEventListener("pointermove", pm);
      canvas.addEventListener("pointerup", pu);
      canvas.addEventListener("pointercancel", pu);
      canvas.addEventListener("dblclick", dbl);
      const enter = () => {
        tile.fps = 60;
        st.idleSince = performance.now() / 1000;
        if (!interactive) api.current?.react();
      };
      el.addEventListener("pointerenter", enter);

      cleanup = () => {
        io.disconnect();
        offLost();
        window.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerdown", pd);
        canvas.removeEventListener("pointermove", pm);
        canvas.removeEventListener("pointerup", pu);
        canvas.removeEventListener("pointercancel", pu);
        canvas.removeEventListener("dblclick", dbl);
        el.removeEventListener("pointerenter", enter);
        removeTile(tile);
        // stop only this mascot's tweens
        root.traverse((o) => gsap.killTweensOf([o.position, o.rotation, o.scale]));
        gsap.killTweensOf(st);
        for (const x of extras) x.traverse((o) => ((o as T3.Mesh).geometry?.dispose?.(), ((o as T3.Mesh).material as T3.Material | undefined)?.dispose?.()));
        rig?.dispose();
        custom?.mixer?.stopAllAction();
        api.current = null;
      };
    })().catch(() => alive && setDead(true));

    return () => {
      alive = false;
      cleanup();
    };
    // rebuild when the look of the character changes; moods are handled below without rebuilding
  }, [kind, color, accent, accessory, outfitKey, size, interactive, model, settings?.motion, settings?.drag, settings?.scale, settings?.quality]);

  useEffect(() => {
    api.current?.mood(mood);
  }, [mood]);

  const keys = (e: React.KeyboardEvent) => {
    if (!interactive) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      api.current?.spin(e.key === "ArrowLeft" ? -6 : 6);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      api.current?.react();
    } else if (e.key === "Escape" || e.key === "Home") api.current?.reset();
  };

  return (
    <span
      ref={host}
      className={cn("relative inline-block align-bottom", className)}
      style={{ width: size, maxWidth: "100%", aspectRatio: "1 / 1" }}
      {...(interactive
        ? { role: "img", tabIndex: 0, "aria-label": `${label ?? "Mascot"} — drag to move or spin, tap or press Enter to make it react`, onKeyDown: keys }
        : {})}
    >
      {/* the 2D drawing stays until the 3D picture is ready, then they cross-fade (and it stays if 3D can't run) */}
      <span className={cn("absolute inset-0 grid place-items-center transition-opacity duration-300 [&>*]:max-h-full [&>*]:max-w-full", ready && !dead ? "opacity-0" : "opacity-100")} aria-hidden={interactive ? true : undefined}>
        {fallback}
      </span>
      {!dead ? (
        <canvas
          ref={cv}
          aria-hidden="true"
          className={cn("absolute inset-0 h-full w-full transition-opacity duration-300", ready ? "opacity-100" : "opacity-0", interactive ? "cursor-grab touch-none active:cursor-grabbing" : "")}
        />
      ) : null}
    </span>
  );
}
