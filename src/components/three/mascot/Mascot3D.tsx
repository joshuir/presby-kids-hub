"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type * as T3 from "three";
import type { Face, Rig, Kind } from "./build";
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
  /** keep the fallback out of sight while loading (it differs from the 3D picture); it still shows if 3D can't run */
  hideFallback?: boolean;
  className?: string;
};

type Gsap = typeof import("gsap").gsap;

let queue: Promise<void> = Promise.resolve();
/** wait for the mascots ahead in the queue, plus a breath for the browser */
const turn = () => (queue = queue.then(() => new Promise((r) => setTimeout(r, 0))));

/**
 * A live 3D mascot. Loads three + gsap lazily, builds the character, registers it as a tile on the shared stage and
 * fades in over the 2D drawing once its first frame is ready (no picture swap if 3D can't run: the drawing stays).
 */
export function Mascot3D({ kind, color, accent, accessory = "none", outfit, mood = "idle", size, interactive, model, settings, label, fallback, hideFallback, className }: Props) {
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
      // nothing is loaded or sculpted until the mascot is about to scroll into view
      await new Promise<void>((go) => {
        const near = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting && alive) return;
          near.disconnect();
          go();
        }, { rootMargin: "300px" });
        near.observe(el);
        cleanup = () => near.disconnect();
      });
      if (!alive) return;
      const [THREE, gmod, build, sig] = await Promise.all([loadThree(), import("gsap"), import("./build"), import("./signature")]);
      // a picker full of mascots is sculpted one at a time, so the page never freezes
      await turn();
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
        if (JSON.parse(outfitKey).neck && rig.scarf) rig.scarf.visible = false;
        if (JSON.parse(outfitKey).face && rig.specs) rig.specs.visible = false;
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
      let aimY = 0;
      const frame = () => {
        const h = Math.max(height * scl * 0.85, bh, bw * 1.08);
        const dist = (h * (size < 90 ? 1.12 : 1.42)) / 2 / Math.tan(((camera.fov / 2) * Math.PI) / 180);
        // big mascots stand a little low in the frame, so there is air above them to jump into
        const aim = cy + (size < 90 ? 0 : h * 0.09);
        camera.position.set(0, aim + h * 0.05, dist);
        camera.lookAt(0, aim, 0);
        aimY = aim;
        camera.updateProjectionMatrix();
      };
      frame();
      // free space above the head at the character's own scale
      const headroom = (aimY + Math.tan(((camera.fov / 2) * Math.PI) / 180) * camera.position.z * 0.97 - box.max.y) / scl - height * 0.12;
      const halfW = Math.tan(((camera.fov / 2) * Math.PI) / 180) * camera.position.z;

      // ---- shared state ----
      const look = { x: 0, y: 0, tx: 0, ty: 0 };
      const st = {
        blinkAt: 1 + Math.random() * 3,
        blink: 0,
        spin: 0.32 + (rig?.turn ?? 0), // a friendly three-quarter view
        spinV: 0,
        spinHome: 0.32 + (rig?.turn ?? 0),
        t0: performance.now() / 1000,
        habitAt: 5 + Math.random() * 7,
        // follow-through: ears and tails trail behind the body
        lastY: 0,
        sway: 0,
        swayV: 0,
        idleSince: 0,
        dragging: false as false | "move" | "spin",
        lift: 0,
        twitchAt: 3 + Math.random() * 4,
      };
      root.rotation.y = st.spin;
      if (rig) rig.hips.idle.userData.y0 = rig.hips.idle.position.y;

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
      // ---- faces: GSAP glides between expressions, so a smile grows instead of being swapped in ----
      const LOOKS: Record<"smile" | "open" | "joy" | "sad" | "o" | "think", Partial<Face>> = {
        smile: { mw: 1, curve: 1, open: 0, browL: 0, browR: 0, browY: 0, lid: 0, joy: 0, droop: 0, wink: 0, blush: 0.6 },
        open: { mw: 1.2, curve: 1, open: 0.85, browL: 0.1, browR: 0.1, browY: 0.03, lid: 0, joy: 0, droop: 0, wink: 0, blush: 0.85 },
        joy: { mw: 1.25, curve: 1, open: 1, browL: 0.1, browR: 0.1, browY: 0.035, lid: 1, joy: 1, droop: 0, wink: 0, blush: 0.95 },
        sad: { mw: 0.75, curve: -0.8, open: 0, browL: -0.38, browR: -0.38, browY: 0.015, lid: 0.12, joy: 0, droop: 0.75, wink: 0, blush: 0.35 },
        o: { mw: 0.5, curve: 0, open: 0.62, browL: 0, browR: 0, browY: 0.045, lid: 0, joy: 0, droop: 0, wink: 0, blush: 0.6 },
        think: { mw: 0.55, curve: 0.25, open: 0, browL: 0.22, browR: -0.12, browY: 0.02, lid: 0.14, joy: 0, droop: 0, wink: 0, blush: 0.5 },
      };
      const express = (m: keyof typeof LOOKS, d = 0.22) => {
        if (rig) gsap.to(rig.face, { ...LOOKS[m], duration: d, ease: "power2.out", overwrite: "auto" });
      };
      let habit: ReturnType<typeof sig.signature> | null = null;
      const playHabit = () => {
        if (!rig) return;
        habit?.kill();
        settle(0.15);
        habit = sig.signature(gsap, rig, kind).delay(0.15);
      };
      const arm = (s: "L" | "R", z: number, x = 0, fore = 0, d = 0.35) => {
        if (!rig) return;
        const sh = s === "L" ? rig.armL.act : rig.armR.act;
        const fo = s === "L" ? rig.foreL.act : rig.foreR.act;
        const k = s === "L" ? -1 : 1;
        gsap.to(sh.rotation, { z: k * (z - rig.armRest), x, duration: d, ease: "back.out(1.6)" });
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
      const jump = (want = 0.45, n = 1) => {
        // never out of its own frame, however tall the character
        const h = Math.min(want, Math.max(0.02, headroom));
        const target = rig ? rig.hips.act : custom!.root;
        const tl = gsap.timeline();
        for (let i = 0; i < n; i++) {
          tl.to(target.scale, { y: 0.86, x: 1.08, z: 1.08, duration: 0.1, ease: "power1.in" })
            .to(target.position, { y: h, duration: 0.26, ease: "power2.out" }, ">")
            .to(target.scale, { y: 1.05, x: 0.965, z: 0.965, duration: 0.18 }, "<")
            .to(target.position, { y: 0, duration: 0.24, ease: "power2.in" })
            .to(target.scale, { y: 0.9, x: 1.06, z: 1.06, duration: 0.08 })
            .to(target.scale, { y: 1, x: 1, z: 1, duration: 0.25, ease: "elastic.out(1,0.5)" });
        }
        return tl;
      };
      const applyMood = (m: Mood3D) => {
        habit?.kill();
        settle(0.25);
        if (custom) {
          if (!playClip(m) && (m === "happy" || m === "cheer")) jump(0.4, m === "cheer" ? 2 : 1);
          return;
        }
        const r = rig!;
        const flyer = r.form === "bird" || r.form === "insect";
        const up = r.form === "swim" ? 1.5 : flyer ? 2.0 : 2.45;
        if (m === "idle") {
          express("smile");
        } else if (m === "happy") {
          express("joy", 0.16);
          arm("L", up, 0, 0.35);
          arm("R", up, 0, 0.35);
          jump(0.36).then(() => {
            if (moodRef.current !== "happy") return;
            arm("L", r.armRest + 0.25);
            arm("R", r.armRest + 0.25);
            express("open", 0.3);
          });
          if (r.tail) gsap.fromTo(r.tail.act.rotation, { y: -0.45 }, { y: 0.45, duration: 0.16, repeat: 7, yoyo: true, ease: "sine.inOut" });
        } else if (m === "cheer") {
          express("joy", 0.14);
          arm("L", up + 0.2, 0, 0.2, 0.22);
          arm("R", up + 0.2, 0, 0.2, 0.22);
          gsap.fromTo([r.foreL.act.rotation, r.foreR.act.rotation], { z: -0.35 }, { z: 0.35, duration: 0.16, repeat: 9, yoyo: true, ease: "sine.inOut" });
          jump(0.42, 2);
          gsap.fromTo(r.hips.act.rotation, { y: 0 }, { y: Math.PI * 2, duration: 0.95, ease: "power2.inOut", delay: 0.12 });
        } else if (m === "sad") {
          express("sad", 0.45);
          gsap.to(r.head.act.rotation, { x: 0.2, z: 0.09, duration: 0.7, ease: "power2.out" });
          gsap.to(r.chest.act.rotation, { x: 0.09, duration: 0.7, ease: "power2.out" });
          gsap.to(r.hips.act.scale, { y: 0.965, x: 1.015, z: 1.015, duration: 0.7 });
          arm("L", 0.12, -0.12);
          arm("R", 0.12, -0.12);
          if (r.earL) {
            gsap.to(r.earL.act.rotation, { x: 0.35, z: 0.3, duration: 0.7, ease: "power2.out" });
            gsap.to(r.earR!.act.rotation, { x: 0.35, z: -0.3, duration: 0.7, ease: "power2.out" });
          }
          if (r.tail) gsap.to(r.tail.act.rotation, { x: -0.3, duration: 0.7 });
        } else if (m === "think") {
          express("think", 0.35);
          gsap.to(r.head.act.rotation, { z: -0.17, x: -0.06, duration: 0.55, ease: "back.out(1.4)" });
          // hand to chin, elbow out; wings and fins just lift a little
          if (r.form === "mammal" || r.form === "reptile") arm("R", 0.5, -1.5, -0.5, 0.5);
          else arm("R", 0.95, -0.3, 0, 0.5);
        } else if (m === "wave") {
          express("open", 0.25);
          arm("R", up, 0, 0, 0.32);
          gsap.fromTo(r.foreR.act.rotation, { z: -0.35 }, { z: 0.55, duration: 0.24, repeat: 7, yoyo: true, ease: "sine.inOut", delay: 0.3 });
          if (flyer || r.form === "swim") gsap.to(r.armR.act.rotation, { x: 0.35, duration: 0.24, repeat: 7, yoyo: true, ease: "sine.inOut", delay: 0.3 });
          gsap.to(r.head.act.rotation, { z: 0.11, duration: 0.45, ease: "back.out(1.6)" });
          gsap.delayedCall(2.2, () => moodRef.current === "wave" && express("smile", 0.4));
        }
      };
      const reactions = [
        () => (rig ? void playHabit() : void jump(0.5)),
        () => applyMood("wave"),
        () => {
          // a happy spin
          const tgt = rig ? rig.hips.act.rotation : custom!.root.rotation;
          gsap.fromTo(tgt, { y: 0 }, { y: Math.PI * 2, duration: 0.8, ease: "back.inOut(1.4)" });
          express("joy", 0.15);
          gsap.delayedCall(0.9, () => applyMood(moodRef.current));
        },
        () => {
          // giggle wobble
          if (!rig) return void jump(0.3);
          express("joy", 0.15);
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
          const swim = rig.form === "swim";
          rig.chest.idle.scale.set(1 + Math.sin(t * 2.2) * 0.01 * amp, 1 + Math.sin(t * 2.2) * 0.02 * amp, 1 + Math.sin(t * 2.2) * 0.012 * amp);
          rig.hips.idle.position.y = rig.hips.idle.userData.y0 + st.lift + (st.lift ? Math.sin(t * 9) * 0.02 : Math.sin(t * (swim ? 1.7 : 2.2)) * (swim ? 0.045 : 0.008) * amp);
          if (swim) rig.hips.idle.rotation.z = Math.sin(t * 1.1) * 0.05 * amp;
          rig.head.idle.rotation.y = look.x * 0.4;
          rig.head.idle.rotation.x = -look.y * 0.2 + Math.sin(t * 1.3) * 0.018 * amp;
          rig.head.idle.rotation.z = Math.sin(t * 0.7) * 0.022 * amp;
          // follow-through: a loose spring pulled by the body's up-and-down speed
          const y = rig.hips.act.position.y + st.lift, vy = Math.max(-6, Math.min(6, (y - st.lastY) / Math.max(dt, 0.008)));
          st.lastY = y;
          st.swayV += (-vy * 0.12 - st.sway) * 90 * Math.min(dt, 0.04) - st.swayV * 9 * Math.min(dt, 0.04);
          st.sway = Math.max(-0.7, Math.min(0.7, st.sway + st.swayV * Math.min(dt, 0.04)));
          if (rig.earL) {
            rig.earL.idle.rotation.x = rig.earR!.idle.rotation.x = -st.sway * 0.8;
          }
          // blink: both lids, quick down and a softer up
          if (t > st.blinkAt) {
            st.blink = 0.18;
            st.blinkAt = t + 2 + Math.random() * 3.5;
          }
          st.blink = Math.max(0, st.blink - dt);
          const f = rig.face, lid = f.lid, b = st.blink;
          f.lookX = look.x;
          f.lookY = look.y;
          if (b > 0 && f.joy < 0.5) f.lid = Math.max(lid, b > 0.12 ? (0.18 - b) / 0.06 : b / 0.12);
          rig.sync();
          f.lid = lid;
          if (rig.tail) {
            rig.tail.idle.rotation.y = Math.sin(t * (calm ? 1.8 : swim ? 4.2 : 2.6)) * (swim ? 0.3 : 0.2) * amp;
            rig.tail.idle.rotation.x = st.sway * 0.7;
          }
          // the odd ear twitch
          if (rig.earL && t > st.twitchAt) {
            st.twitchAt = t + 3 + Math.random() * 5;
            const ear = Math.random() < 0.5 ? rig.earL : rig.earR!;
            gsap.fromTo(ear.idle.rotation, { z: 0 }, { z: (ear === rig.earL ? 0.22 : -0.22), duration: 0.08, yoyo: true, repeat: 3 });
          }
          // every now and then, a habit of its own (big mascots only; small tiles stay quiet)
          if (size >= 90 && !calm && !st.dragging && moodRef.current === "idle" && t - st.t0 > st.habitAt) {
            st.t0 = t;
            st.habitAt = 9 + Math.random() * 8;
            playHabit();
          }
          const arms = Math.sin(t * 2.2) * 0.035 * amp - st.sway * 0.35, fin = swim ? Math.sin(t * 3.4) * 0.22 * amp : 0;
          rig.armL.idle.rotation.z = -(rig.armRest + arms + fin);
          rig.armR.idle.rotation.z = rig.armRest + arms + fin;
          // dangling legs while held
          const swing = st.lift ? Math.sin(t * 8) * 0.35 : 0;
          rig.legL.idle.rotation.x = swing;
          rig.legR.idle.rotation.x = -swing;
          for (const l of rig.live) {
            if (l.tag === "buzz") l.o.rotation.y = l.side * (0.25 + Math.sin(t * 55) * 0.4);
            else if (l.tag === "joey") l.o.position.y = l.y + Math.sin(t * 2.6) * 0.018 + st.sway * 0.12;
            else if (l.tag === "ant") l.o.rotation.set(-st.sway + Math.sin(t * 2.4) * 0.05, 0, l.side * Math.sin(t * 1.9 + l.side) * 0.05);
            else if (l.tag === "flutter") l.o.rotation.z = Math.sin(t * 5) * 0.1;
            else if (l.tag === "spout") l.o.rotation.z = Math.sin(t * 2) * 0.05;
          }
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
            express("o", 0.12);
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
        habit?.kill();
        if (rig) gsap.killTweensOf(rig.face);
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
      <span className={cn("absolute inset-0 grid place-items-center transition-opacity duration-300 [&>*]:max-h-full [&>*]:max-w-full", !dead && (ready || hideFallback) ? "opacity-0" : "opacity-100")} aria-hidden={interactive ? true : undefined}>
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
