import type * as T3 from "three";
import { buildMascot } from "./mascot/build";
import { worldBase } from "./worldMap";

/**
 * Bespoke 3D concepts for each page's hero, built from code (no model downloads, tiny bundle).
 * Toon-shaded in the ministry palette so they read like a children's picture book.
 *
 * Each builder returns the world's root group plus the parts a visitor can tap (they bounce and spin).
 * Every part can carry `userData.float = { amp, speed, phase }` for its idle bob, and `userData.sway` (turns from side to side).
 */

export type WorldKey =
  | "home" | "about" | "classes" | "class-view" | "lesson" | "events" | "blog" | "gallery" | "resources"
  | "games" | "mascots" | "contact" | "collection" | "safeguarding" | "accessibility" | "privacy" | "terms" | "cookies" | "default";

export type Built = { root: T3.Group; parts: T3.Object3D[]; tick?: (t: number) => void; caption: string; /** settles once every picture used in the world has loaded */ ready?: Promise<unknown> };

export const PAL = {
  ink: 0x0b1530,
  cream: 0xfbfaf7,
  white: 0xffffff,
  blue: 0x2563eb,
  sky: 0x93c5fd,
  sun: 0xffc53d,
  coral: 0xff7a59,
  mint: 0x22c55e,
  brown: 0x8a5a3b,
  wood: 0xc58b5a,
  red: 0xef4444,
  orange: 0xff9f1c,
  lilac: 0xa5b4fc,
};

type Ctx = { THREE: typeof T3; small: boolean };

export function buildWorld(key: string, ctx: Ctx): Built {
  const { THREE } = ctx;
  const base = worldBase(key);
  // the same "random" every time, so the world opens exactly as its still picture shows it
  let seed = [...base].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // three-step toon ramp: flat, friendly shading
  const ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const mats = new Map<number, T3.Material>();
  const mat = (c: number, emissive = 0) => {
    const k = c * 10 + (emissive ? 1 : 0);
    if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, emissive: emissive ? c : 0x000000, emissiveIntensity: emissive }));
    return mats.get(k)!;
  };
  const mesh = (g: T3.BufferGeometry, c: number, e = 0) => new THREE.Mesh(g, mat(c, e));
  const ext = (shape: T3.Shape, depth = 0.35, bevel = 0.08) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 14 });
    g.center();
    return g;
  };
  const rrect = (w: number, h: number, r: number) => {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const rbox = (w: number, h: number, d: number, c: number, r = 0.12) => mesh(ext(rrect(w - r * 2, h - r * 2, Math.min(r, (Math.min(w, h) - r * 2) / 2 - 0.01) || 0.01), Math.max(0.01, d - r * 2), r), c);
  const heart = () => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.9);
    s.bezierCurveTo(-1.3, 0.1, -0.9, 1.0, 0, 0.45);
    s.bezierCurveTo(0.9, 1.0, 1.3, 0.1, 0, -0.9);
    return s;
  };
  const star = (outer = 1, inner = 0.45, n = 5) => {
    const s = new THREE.Shape();
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? inner : outer;
      const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    return s;
  };
  const cross = () => {
    const s = new THREE.Shape();
    const p = [[-0.22, 1.2], [0.22, 1.2], [0.22, 0.42], [0.72, 0.42], [0.72, 0.02], [0.22, 0.02], [0.22, -1.2], [-0.22, -1.2], [-0.22, 0.02], [-0.72, 0.02], [-0.72, 0.42], [-0.22, 0.42]];
    p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    return s;
  };
  /** the same characters as in the games, standing in a page's hero */
  const friend = (kind: "lamb" | "dove", color: string, accent: string) => {
    const rig = buildMascot(THREE, kind, { color, accent, small: ctx.small });
    const g = new THREE.Group();
    rig.root.position.y = -rig.height / 2;
    g.add(rig.root);
    const blink = (t: number) => {
      const b = t % 3.4;
      rig.face.lid = b < 0.16 ? 1 - Math.abs(b - 0.08) / 0.08 : 0;
      rig.sync();
    };
    return { g, rig, blink };
  };
  const cloud = (scale = 1) => {
    const g = new THREE.Group();
    [[0, 0, 0.55], [0.55, -0.08, 0.42], [-0.55, -0.1, 0.4], [0.25, 0.3, 0.38]].forEach(([x, y, r]) => {
      const m = mesh(new THREE.SphereGeometry(r, 18, 14), PAL.white);
      m.position.set(x, y, 0);
      g.add(m);
    });
    g.scale.setScalar(scale);
    return g;
  };
  const floaty = (o: T3.Object3D, amp = 0.12, speed = 1, phase = rnd() * 6) => {
    o.userData.float = { amp, speed, phase, y: o.position.y };
    return o;
  };
  const blob = (r = 1.6) => {
    // soft round shadow on the "floor"
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, "rgba(11,21,48,.22)");
    gr.addColorStop(1, "rgba(11,21,48,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  const sparkles = (n: number, color: number, spread = 3.4) => {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = mesh(ext(star(0.16, 0.07, 4), 0.04, 0.02), color, 0.25);
      m.position.set((rnd() - 0.5) * spread * 2, rnd() * spread - 0.6, (rnd() - 0.5) * 1.6);
      m.userData.sway = 0.6 + rnd();
      floaty(m, 0.18, 0.8 + rnd());
      g.add(m);
    }
    return g;
  };
  const letterBlock = (ch: string, c: number) => {
    // a wooden ABC block: letter painted on the faces with a canvas texture
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const x = cv.getContext("2d")!;
    x.fillStyle = "#" + c.toString(16).padStart(6, "0");
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = "rgba(255,255,255,.9)";
    x.lineWidth = 8;
    x.strokeRect(10, 10, 108, 108);
    x.fillStyle = "#fff";
    x.font = "900 84px system-ui, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(ch, 64, 70);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshToonMaterial({ map: tex, gradientMap: ramp }));
    return m;
  };
  const book = (cover: number, w = 1.5, h = 2, d = 0.35) => {
    const g = new THREE.Group();
    const c = rbox(w, h, d, cover, 0.06);
    const pages = rbox(w - 0.12, h - 0.14, d - 0.1, PAL.cream, 0.03);
    pages.position.x = 0.05;
    g.add(c, pages);
    return g;
  };
  const balloon = (c: number) => {
    const g = new THREE.Group();
    const b = mesh(new THREE.SphereGeometry(0.55, 24, 18), c);
    b.scale.set(1, 1.18, 1);
    const knot = mesh(new THREE.ConeGeometry(0.09, 0.14, 10), c);
    knot.position.y = -0.68;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4), mat(PAL.ink));
    str.position.y = -1.42;
    g.add(b, knot, str);
    return g;
  };

  const root = new THREE.Group();
  const parts: T3.Object3D[] = [];
  const add = (o: T3.Object3D, tappable = true) => {
    root.add(o);
    if (tappable) parts.push(o);
    return o;
  };
  const shadow = blob(2.4);
  shadow.position.y = -2.1;
  root.add(shadow);
  let caption = "";
  let tick: ((t: number) => void) | undefined;
  let ready: Promise<unknown> | undefined;

  switch (base) {
    case "ark": {
      // Noah's ark on a wave, rainbow behind, the dove coming home
      caption = "Noah’s ark, the rainbow and the dove";
      const ark = new THREE.Group();
      const hullS = new THREE.Shape();
      hullS.moveTo(-1.9, 0.3);
      hullS.lineTo(1.9, 0.3);
      hullS.quadraticCurveTo(1.6, -0.75, 0.9, -0.85);
      hullS.lineTo(-0.9, -0.85);
      hullS.quadraticCurveTo(-1.6, -0.75, -1.9, 0.3);
      const hull = mesh(ext(hullS, 1.4, 0.1), PAL.wood);
      const cabin = rbox(1.9, 0.9, 1.1, PAL.cream, 0.1);
      cabin.position.y = 0.8;
      const roofS = new THREE.Shape();
      roofS.moveTo(-1.15, 0);
      roofS.lineTo(1.15, 0);
      roofS.lineTo(0, 0.55);
      roofS.lineTo(-1.15, 0);
      const roof = mesh(ext(roofS, 1.2, 0.06), PAL.coral);
      roof.position.y = 1.42;
      [-0.5, 0, 0.5].forEach((x) => {
        const w = rbox(0.28, 0.28, 0.06, PAL.blue, 0.05);
        w.position.set(x, 0.85, 0.6);
        ark.add(w);
      });
      ark.add(hull, cabin, roof);
      ark.position.y = -0.7;
      floaty(ark, 0.12, 0.9, 0);
      ark.userData.rock = true;
      add(ark);
      const wave = mesh(new THREE.TorusGeometry(2.6, 0.32, 12, 48, Math.PI), PAL.sky);
      wave.rotation.set(Math.PI / 2, 0, 0);
      wave.scale.set(1, 0.55, 1);
      wave.position.set(0, -1.45, 0);
      add(wave, false);
      const rainbow = new THREE.Group();
      [PAL.red, PAL.orange, PAL.sun, PAL.mint, PAL.blue, PAL.lilac].forEach((c, i) => {
        const arc = mesh(new THREE.TorusGeometry(3.3 - i * 0.24, 0.12, 10, 40, Math.PI), c);
        rainbow.add(arc);
      });
      rainbow.position.set(0, -0.6, -1.6);
      add(rainbow);
      const dot = friend("dove", "#E0F2FE", "#BAE6FD");
      const d = dot.g;
      d.scale.setScalar(0.72);
      d.rotation.y = -0.35;
      // in flight: feet tucked up, leaning forward
      dot.rig.root.rotation.x = 0.22;
      dot.rig.legL.act.rotation.x = dot.rig.legR.act.rotation.x = 1.1;
      d.position.set(1.0, 2.0, 0.9);
      floaty(d, 0.25, 1.4);
      add(d);
      const sunM = mesh(new THREE.SphereGeometry(0.55, 24, 18), PAL.sun, 0.35);
      sunM.position.set(-2.3, 2.2, -1);
      add(sunM);
      const c1 = cloud(0.8);
      c1.position.set(-1.6, 2.6, -0.4);
      floaty(c1, 0.15, 0.6);
      add(c1);
      tick = (t) => {
        ark.rotation.z = Math.sin(t * 0.9) * 0.05;
        d.rotation.z = Math.sin(t * 1.5) * 0.08;
        const flap = 1.45 + Math.sin(t * 7) * 0.55;
        dot.rig.armL.act.rotation.z = -flap;
        dot.rig.armR.act.rotation.z = flap;
        dot.blink(t);
      };
      break;
    }
    case "tree": {
      // a tree of faith: hearts grow as its fruit, a small cross on the hill
      caption = "A tree of faith with hearts for fruit";
      const hill = mesh(new THREE.SphereGeometry(2.4, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.6), PAL.mint);
      hill.position.y = -2.6;
      add(hill, false);
      const trunk = mesh(new THREE.CylinderGeometry(0.22, 0.38, 2.2, 12), PAL.brown);
      trunk.position.y = -0.6;
      add(trunk, false);
      const crown = new THREE.Group();
      [[0, 1.0, 0, 1.15], [-0.85, 0.65, 0.2, 0.8], [0.85, 0.7, 0.1, 0.85], [0, 1.6, -0.2, 0.8]].forEach(([x, y, z, r]) => {
        const m = mesh(new THREE.IcosahedronGeometry(r, 1), 0x34d27a);
        m.position.set(x, y, z);
        crown.add(m);
      });
      add(crown);
      const fruitAt = [[-0.6, 1.0, 0.9], [0.55, 1.35, 0.8], [0.95, 0.4, 0.7], [-1.1, 0.35, 0.6], [0.1, 0.55, 1.1]];
      fruitAt.forEach(([x, y, z], i) => {
        const h = mesh(ext(heart(), 0.25, 0.06), i % 2 ? PAL.coral : PAL.red);
        h.scale.setScalar(0.28);
        h.position.set(x, y, z);
        floaty(h, 0.06, 1.2);
        add(h);
      });
      const cr = mesh(ext(cross(), 0.2, 0.04), PAL.sun, 0.2);
      cr.scale.setScalar(0.5);
      cr.position.set(1.75, -0.72, 0.75);
      add(cr);
      const c1 = cloud(0.7);
      c1.position.set(-2.1, 2.3, -0.6);
      floaty(c1, 0.12, 0.5);
      add(c1);
      break;
    }
    case "blocks": {
      // ABC blocks, a Bible-story book and a pencil: a classroom for every age
      caption = "Learning blocks, a story book and a pencil";
      const cols = [PAL.blue, PAL.coral, PAL.sun, PAL.mint, PAL.blue, PAL.coral];
      const at: [string, number, number, number, number][] = [["A", -1.1, -1.5, 0.2, 0.2], ["B", 0, -1.5, 0, -0.15], ["C", 1.1, -1.5, 0.1, 0.1], ["G", -0.55, -0.45, 0.1, 0.3], ["O", 0.55, -0.45, 0, -0.2], ["D", 0, 0.6, 0.05, 0.4]];
      at.forEach(([ch, x, y, z, r], i) => {
        const b = letterBlock(ch, cols[i]);
        b.position.set(x, y, z);
        b.rotation.y = r;
        b.userData.rest = { y };
        add(b);
      });
      const bk = book(PAL.blue, 1.4, 1.9, 0.3);
      bk.position.set(2.1, 0.4, -0.4);
      bk.rotation.set(0.1, -0.5, 0.25);
      floaty(bk, 0.15, 0.8);
      add(bk);
      const pencil = new THREE.Group();
      const body = mesh(new THREE.CylinderGeometry(0.14, 0.14, 2, 6), PAL.sun);
      const tip = mesh(new THREE.ConeGeometry(0.14, 0.4, 6), PAL.wood);
      tip.position.y = -1.2;
      const lead = mesh(new THREE.ConeGeometry(0.05, 0.14, 6), PAL.ink);
      lead.position.y = -1.36;
      const rubber = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 6), PAL.coral);
      rubber.position.y = 1.12;
      pencil.add(body, tip, lead, rubber);
      pencil.position.set(-2.1, 0.6, 0.3);
      pencil.rotation.z = -0.6;
      floaty(pencil, 0.2, 1.1);
      add(pencil);
      root.add(sparkles(ctx.small ? 4 : 7, PAL.sun));
      break;
    }
    case "bible": {
      // an open Bible with a glowing star above it: the lesson
      caption = "An open Bible with a light shining over it";
      const g = new THREE.Group();
      const pageS = rrect(1.5, 2, 0.08);
      [-1, 1].forEach((side) => {
        const cover = mesh(ext(rrect(1.6, 2.1, 0.1), 0.06, 0.02), 0x7a2e2e);
        cover.position.set(side * 0.8, 0, -0.05);
        cover.rotation.y = side * 0.25;
        const page = mesh(ext(pageS, 0.12, 0.02), PAL.cream);
        page.position.set(side * 0.78, 0, 0.06);
        page.rotation.y = side * 0.25;
        g.add(cover, page);
        for (let i = 0; i < 5; i++) {
          const line = rbox(1.0, 0.05, 0.02, 0xc9c3b8, 0.01);
          line.position.set(side * 0.78, 0.6 - i * 0.28, 0.16);
          line.rotation.y = side * 0.25;
          g.add(line);
        }
      });
      g.rotation.x = -0.6;
      g.position.y = -0.9;
      add(g);
      const st = mesh(ext(star(), 0.3, 0.08), PAL.sun, 0.45);
      st.scale.setScalar(0.65);
      st.position.y = 1.5;
      st.userData.sway = 0.6;
      floaty(st, 0.2, 1);
      add(st);
      const glow = mesh(new THREE.ConeGeometry(1.4, 2.4, 24, 1, true), PAL.sun, 0.6);
      (glow.material as T3.Material).transparent = true;
      (glow.material as T3.MeshToonMaterial).opacity = 0.18;
      glow.position.y = 0.3;
      add(glow, false);
      root.add(sparkles(ctx.small ? 4 : 8, PAL.sun));
      break;
    }
    case "party": {
      // the star of Bethlehem, balloons and a gift: something to gather for
      caption = "A shining star, balloons and a gift";
      const st = mesh(ext(star(), 0.35, 0.1), PAL.sun, 0.35);
      st.scale.setScalar(0.95);
      st.position.set(0, 0.9, 0);
      st.userData.sway = 0.5;
      floaty(st, 0.15, 0.8);
      add(st);
      [[PAL.coral, -1.9, 0.6], [PAL.blue, 1.9, 0.9], [PAL.mint, -1.2, 1.6], [PAL.sun, 1.3, 1.9]].forEach(([c, x, y], i) => {
        const b = balloon(c);
        b.position.set(x, y, -0.3 - i * 0.2);
        floaty(b, 0.22, 0.8 + i * 0.15);
        add(b);
      });
      const gift = new THREE.Group();
      const box = rbox(1.3, 1, 1.3, PAL.coral, 0.08);
      const lid = rbox(1.45, 0.3, 1.45, PAL.red, 0.06);
      lid.position.y = 0.6;
      const r1 = rbox(0.22, 1.36, 1.36, PAL.sun, 0.03);
      const r2 = rbox(1.36, 1.36, 0.22, PAL.sun, 0.03);
      r1.position.y = r2.position.y = 0.15;
      gift.add(box, lid, r1, r2);
      gift.position.set(0, -1.4, 0.4);
      gift.rotation.y = 0.5;
      add(gift);
      root.add(sparkles(ctx.small ? 5 : 10, PAL.coral));
      break;
    }
    case "bubbles": {
      // speech bubbles with a heart and a "like": stories and news shared together
      caption = "Speech bubbles sharing hearts and good news";
      const bub = (c: number, w: number, h: number) => {
        const g = new THREE.Group();
        const b = rbox(w, h, 0.4, c, 0.35);
        const tail = mesh(new THREE.ConeGeometry(0.22, 0.5, 4), c);
        tail.rotation.z = Math.PI * 0.85;
        tail.position.set(-w / 2 + 0.45, -h / 2 - 0.1, 0);
        g.add(b, tail);
        return g;
      };
      const b1 = bub(PAL.blue, 2.4, 1.4);
      b1.position.set(-0.6, 0.6, 0);
      const h = mesh(ext(heart(), 0.25, 0.06), PAL.white);
      h.scale.setScalar(0.38);
      h.position.set(0, 0, 0.3);
      b1.add(h);
      floaty(b1, 0.15, 0.8);
      add(b1);
      const b2 = bub(PAL.sun, 1.8, 1.1);
      b2.position.set(1.2, -0.9, 0.5);
      b2.scale.x = -1;
      for (let i = 0; i < 3; i++) {
        const dot = mesh(new THREE.SphereGeometry(0.12, 12, 10), PAL.ink);
        dot.position.set(-0.45 + i * 0.45, 0, 0.3);
        b2.add(dot);
      }
      floaty(b2, 0.15, 1.1);
      add(b2);
      const b3 = bub(PAL.coral, 1.2, 0.9);
      b3.position.set(-1.8, -1.3, 0.3);
      const st = mesh(ext(star(0.3, 0.14), 0.12, 0.03), PAL.white);
      st.position.z = 0.3;
      b3.add(st);
      floaty(b3, 0.2, 1.3);
      add(b3);
      root.add(sparkles(ctx.small ? 3 : 6, PAL.coral));
      break;
    }
    case "frames": {
      // a ring of photo frames orbiting a camera: memories of the ministry
      caption = "Photo frames circling a camera";
      const cam = new THREE.Group();
      const bodyC = rbox(1.6, 1.1, 0.8, PAL.ink, 0.15);
      const lens = mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.4, 24), 0x334155);
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.55;
      const glass = mesh(new THREE.CircleGeometry(0.3, 24), PAL.sky, 0.3);
      glass.position.z = 0.76;
      const flash = rbox(0.35, 0.2, 0.2, PAL.sun, 0.05);
      flash.position.set(0.5, 0.62, 0);
      cam.add(bodyC, lens, glass, flash);
      cam.scale.setScalar(1.3);
      cam.rotation.x = 0.15;
      add(cam);
      const ring = new THREE.Group();
      const n = ctx.small ? 5 : 7;
      const cols = [PAL.blue, PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac, PAL.orange];
      for (let i = 0; i < n; i++) {
        const f = new THREE.Group();
        const frame = rbox(1.15, 1.35, 0.08, PAL.white, 0.05);
        const pic = rbox(0.95, 0.92, 0.05, cols[i % cols.length], 0.04);
        pic.position.set(0, 0.12, 0.05);
        // a little sun + hill in each photo
        const sunP = mesh(new THREE.CircleGeometry(0.12, 16), PAL.white);
        sunP.position.set(0.22, 0.35, 0.16);
        const hillP = mesh(new THREE.CircleGeometry(0.34, 20, 0, Math.PI), PAL.white);
        hillP.position.set(-0.08, -0.3, 0.155);
        f.add(sunP, hillP);
        f.add(frame, pic);
        const a = (i / n) * Math.PI * 2 + 0.5;
        f.position.set(Math.cos(a) * 2.3, Math.sin(a) * -0.95 + Math.cos(a * 2) * 0.12, Math.sin(a) * 1.9);
        ring.add(f);
        parts.push(f);
      }
      root.add(ring);
      // the photos travel round the camera and always face the visitor (no blank backs, no thin edges)
      tick = (t) => {
        ring.rotation.y = Math.sin(t * 0.3) * 0.45;
        ring.children.forEach((f) => (f.rotation.y = -ring.rotation.y));
      };
      break;
    }
    case "books": {
      // a stack of books and a download arrow: the resource vault
      caption = "A stack of books and a download arrow";
      const cols = [PAL.blue, PAL.coral, PAL.sun, PAL.mint];
      cols.forEach((c, i) => {
        // a book lying flat: cover, cream page block showing on three sides, a spine band
        const b = new THREE.Group();
        const w = 2.3 - i * 0.18, d = 1.6 - i * 0.08;
        const cover = rbox(w, 0.42, d, c, 0.06);
        const pages = rbox(w - 0.1, 0.3, d - 0.08, PAL.cream, 0.03);
        pages.position.set(0.08, 0, 0);
        const band = rbox(0.12, 0.44, d * 0.98, PAL.white, 0.02);
        band.position.x = -w / 2 + 0.28;
        b.add(cover, pages, band);
        b.position.y = -1.55 + i * 0.47;
        b.rotation.y = i % 2 ? 0.22 : -0.15;
        add(b);
      });
      const arrow = new THREE.Group();
      const shaft = rbox(0.35, 0.9, 0.35, PAL.blue, 0.08);
      const headS = new THREE.Shape();
      headS.moveTo(-0.55, 0);
      headS.lineTo(0.55, 0);
      headS.lineTo(0, -0.6);
      headS.lineTo(-0.55, 0);
      const head = mesh(ext(headS, 0.3, 0.06), PAL.blue);
      head.position.y = -0.7;
      arrow.add(shaft, head);
      arrow.position.set(0, 1.4, 0);
      floaty(arrow, 0.25, 1.4);
      add(arrow);
      root.add(sparkles(ctx.small ? 3 : 6, PAL.mint));
      break;
    }
    case "trophy": {
      // a trophy, dice and Pip the lamb: play your way through the Bible
      caption = "A trophy, play dice and Pip the lamb";
      const pts = [new THREE.Vector2(0.0, -1.2), new THREE.Vector2(0.7, -1.2), new THREE.Vector2(0.7, -1.05), new THREE.Vector2(0.25, -0.95), new THREE.Vector2(0.16, -0.4), new THREE.Vector2(0.3, -0.25), new THREE.Vector2(0.85, 0.2), new THREE.Vector2(0.95, 1.0), new THREE.Vector2(0.0, 1.0)];
      const cup = mesh(new THREE.LatheGeometry(pts, 28), PAL.sun, 0.15);
      [-1, 1].forEach((s) => {
        const h = mesh(new THREE.TorusGeometry(0.35, 0.08, 10, 20, Math.PI), PAL.sun, 0.15);
        h.rotation.z = s * Math.PI / 2;
        h.position.set(s * 0.95, 0.45, 0);
        cup.add(h);
      });
      const st = mesh(ext(star(0.3, 0.14), 0.08, 0.02), PAL.coral);
      st.position.set(0, 0.45, 0.9);
      cup.add(st);
      cup.position.set(-0.2, 0, 0);
      add(cup);
      const die = (c: number) => {
        const d = rbox(0.8, 0.8, 0.8, c, 0.14);
        const dots = [[0, 0]];
        dots.forEach(([x, y]) => {
          const p = mesh(new THREE.SphereGeometry(0.09, 10, 8), PAL.white);
          p.position.set(x, y, 0.42);
          d.add(p);
        });
        return d;
      };
      const d1 = die(PAL.coral);
      d1.position.set(1.6, -1.4, 0.5);
      d1.rotation.set(0.4, 0.6, 0.2);
      add(d1);
      const d2 = die(PAL.blue);
      d2.position.set(2.1, 0.8, -0.3);
      d2.rotation.set(0.7, 0.2, 0.5);
      floaty(d2, 0.25, 1.2);
      add(d2);
      const lumi = friend("lamb", "#F8FAFC", "#FBCFE8");
      const l = lumi.g;
      l.scale.setScalar(1.05);
      l.position.set(-1.95, -1.0, 0.7);
      l.rotation.y = 0.35;
      add(l);
      root.add(sparkles(ctx.small ? 4 : 8, PAL.sun));
      tick = (t) => {
        // hops with a squash on landing, arms up at the top, a nod in time
        const h = Math.abs(Math.sin(t * 2.2)), r = lumi.rig;
        r.hips.act.position.y = h * 0.3;
        r.hips.act.scale.set(1.05 - h * 0.07, 0.93 + h * 0.1, 1.05 - h * 0.07);
        r.armL.act.rotation.z = -h * 1.5;
        r.armR.act.rotation.z = h * 1.5;
        r.earL!.act.rotation.z = -h * 0.35;
        r.earR!.act.rotation.z = h * 0.35;
        r.head.act.rotation.z = Math.sin(t * 2.2) * 0.08;
        r.face.open = 0.75;
        r.face.mw = 1.15;
        lumi.blink(t);
      };
      break;
    }
    case "plane": {
      // a paper plane looping around an envelope with a heart seal: say hello
      caption = "A paper plane flying round a letter";
      const env = new THREE.Group();
      const bodyE = rbox(2.4, 1.6, 0.25, PAL.white, 0.08);
      const flapS = new THREE.Shape();
      flapS.moveTo(-1.15, 0.75);
      flapS.lineTo(1.15, 0.75);
      flapS.lineTo(0, -0.15);
      flapS.lineTo(-1.15, 0.75);
      const flap = mesh(ext(flapS, 0.05, 0.02), 0xe8eefc);
      flap.position.set(0, 0.25, 0.18);
      const seal = mesh(ext(heart(), 0.12, 0.04), PAL.coral);
      seal.scale.setScalar(0.25);
      seal.position.set(0, 0, 0.28);
      env.add(bodyE, flap, seal);
      env.rotation.set(-0.1, -0.25, 0.05);
      env.scale.setScalar(1.15);
      env.position.y = -0.4;
      floaty(env, 0.12, 0.7);
      add(env);
      const planeG = new THREE.Group();
      const geo = new THREE.BufferGeometry();
      const v = new Float32Array([0, 0, 0.9, -0.55, 0, -0.5, 0, 0.05, -0.35, 0, 0, 0.9, 0, 0.05, -0.35, 0.55, 0, -0.5, 0, 0, 0.9, 0, -0.25, -0.4, 0, 0.05, -0.35]);
      geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
      geo.computeVertexNormals();
      const pm = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: PAL.blue, gradientMap: ramp, side: THREE.DoubleSide }));
      pm.scale.setScalar(1.7);
      planeG.add(pm);
      add(planeG);
      tick = (t) => {
        const a = t * 0.8 + 2.5;
        planeG.position.set(Math.cos(a) * 2.3, 0.9 + Math.sin(a * 2) * 0.45, Math.sin(a) * 1.5);
        planeG.rotation.set(0, -a, Math.sin(a) * 0.3);
      };
      root.add(sparkles(ctx.small ? 3 : 6, PAL.coral));
      break;
    }
    case "tee": {
      // a ministry tee on a hanger, a cap and a heart badge: wear your faith
      caption = "A ministry T-shirt on a hanger with a cap";
      const teeS = new THREE.Shape();
      const p = [[-0.55, 1.0], [-0.25, 1.1], [0, 0.95], [0.25, 1.1], [0.55, 1.0], [1.25, 0.55], [1.0, 0.05], [0.7, 0.25], [0.7, -1.2], [-0.7, -1.2], [-0.7, 0.25], [-1.0, 0.05], [-1.25, 0.55]];
      p.forEach(([x, y], i) => (i ? teeS.lineTo(x, y) : teeS.moveTo(x, y)));
      const tee = mesh(ext(teeS, 0.25, 0.08), PAL.blue);
      const h = mesh(ext(heart(), 0.08, 0.02), PAL.white);
      h.scale.setScalar(0.25);
      h.position.set(0, 0.2, 0.2);
      tee.add(h);
      const hook = mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 20, Math.PI * 1.4), 0x9ca3af);
      hook.position.set(0, 1.45, 0);
      const bar = mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.0, 8), 0x9ca3af);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 1.05;
      const hanger = new THREE.Group();
      hanger.add(tee, hook, bar);
      hanger.position.y = 0.2;
      hanger.userData.swing = true;
      add(hanger);
      const cap = new THREE.Group();
      const crown = mesh(new THREE.SphereGeometry(0.55, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), PAL.coral);
      const brim = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 24, 1, false, 0, Math.PI), PAL.coral);
      brim.position.set(0, 0, 0.3);
      cap.add(crown, brim);
      cap.position.set(1.9, -1.3, 0.4);
      cap.rotation.y = -0.6;
      add(cap);
      root.add(sparkles(ctx.small ? 3 : 6, PAL.sun));
      tick = (t) => {
        hanger.rotation.z = Math.sin(t * 1.3) * 0.08;
      };
      break;
    }
    case "crew": {
      // the Children's Service mascots together on their stage; each one can be picked up, moved and dropped
      caption = "The Children's Service mascots together: lion, bear, lamb, giraffe, kangaroo, bee and butterfly";
      const disc = mesh(new THREE.CylinderGeometry(2.75, 2.9, 0.34, 48), PAL.blue);
      disc.position.y = -2;
      const top = mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.06, 48), PAL.sky);
      top.position.y = -1.82;
      root.add(disc, top);
      const load = new THREE.TextureLoader();
      const waits: Promise<unknown>[] = [];
      const stand = (id: string, pose: string, x: number, z: number, h: number, y = 0) => {
        const g = new THREE.Group();
        const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02 });
        waits.push(load.loadAsync(`/presby-mascots/${id}/${id}-${pose}.webp`).then((tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          m.map = tex;
          m.needsUpdate = true;
        }));
        const sp = new THREE.Sprite(m);
        sp.scale.set(h * 0.8, h, 1);
        sp.position.y = h * 0.46;
        g.add(sp);
        g.position.set(x, -1.8 + y, z);
        add(g);
        return g;
      };
      stand("giraffe", "waving", -1.05, -1.2, 3.7);
      stand("kangaroo", "happy", 1.15, -1.1, 3.2);
      stand("bear", "waving", -1.75, 0.1, 2.75);
      stand("lamb", "happy", 1.75, 0.3, 2.35);
      stand("lion", "excited", 0, 0.95, 2.9);
      floaty(stand("bee", "waving", -2.35, 0.2, 1.55, 2.75), 0.16, 1.3);
      floaty(stand("butterfly", "happy", 2.3, 0, 1.65, 2.6), 0.16, 1.1);
      root.add(sparkles(ctx.small ? 4 : 7, PAL.sun));
      ready = Promise.all(waits);
      break;
    }
    case "film": {
      // a screen with a play button, a clapperboard and a story book: watch, then answer
      caption = "A cinema screen with a play button, a clapperboard and a book";
      const tv = new THREE.Group();
      const shell = rbox(3.5, 2.3, 0.4, PAL.ink, 0.2);
      const glass = rbox(3.05, 1.85, 0.1, PAL.sky, 0.05);
      glass.position.z = 0.2;
      const knob = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 40), PAL.coral);
      knob.rotation.x = Math.PI / 2;
      knob.position.z = 0.36;
      const tri = new THREE.Shape();
      tri.moveTo(-0.2, 0.3);
      tri.lineTo(0.32, 0);
      tri.lineTo(-0.2, -0.3);
      tri.closePath();
      const play = mesh(ext(tri, 0.08, 0.03), PAL.white);
      play.position.set(0.05, 0, 0.5);
      const neck = rbox(0.5, 0.7, 0.3, PAL.ink, 0.06);
      neck.position.y = -1.4;
      const foot = rbox(1.7, 0.2, 0.9, PAL.ink, 0.08);
      foot.position.y = -1.75;
      tv.add(shell, glass, knob, play, neck, foot);
      tv.position.set(0, 0.35, 0);
      add(tv);
      const clap = new THREE.Group();
      const slate = rbox(1.35, 0.95, 0.14, 0x1e293b, 0.05);
      const line = rbox(0.95, 0.1, 0.04, PAL.white, 0.015);
      line.position.set(0, 0.08, 0.1);
      const line2 = rbox(0.6, 0.1, 0.04, PAL.sun, 0.015);
      line2.position.set(-0.17, -0.18, 0.1);
      const arm = new THREE.Group();
      const bar = rbox(1.35, 0.24, 0.14, PAL.white, 0.04);
      bar.position.x = 0.62;
      arm.add(bar);
      for (let i = 0; i < 4; i++) {
        const st = rbox(0.15, 0.22, 0.05, 0x1e293b, 0.015);
        st.position.set(0.16 + i * 0.31, 0, 0.08);
        st.rotation.z = -0.35;
        arm.add(st);
      }
      arm.position.set(-0.62, 0.6, 0);
      clap.add(slate, line, line2, arm);
      clap.position.set(1.95, -1.2, 0.8);
      clap.rotation.set(0, -0.3, -0.1);
      add(clap);
      const b = book(PAL.mint, 1.2, 1.6, 0.34);
      b.rotation.set(-0.35, 0.5, 0.22);
      b.position.set(-2.05, -1.25, 0.7);
      add(b);
      const s1 = mesh(ext(star(0.42, 0.19), 0.14, 0.04), PAL.sun, 0.25);
      s1.position.set(-1.95, 1.75, 0.2);
      s1.userData.sway = 0.8;
      floaty(s1, 0.14, 0.9);
      add(s1);
      root.add(sparkles(ctx.small ? 3 : 6, PAL.sun));
      tick = (t) => {
        // the clapperboard snaps shut every few seconds
        const c = t % 4.5;
        arm.rotation.z = c < 0.12 ? 0.42 * (1 - c / 0.12) : Math.min(0.42, (c - 0.12) * 0.5);
        play.scale.setScalar(1 + Math.max(0, Math.sin(t * 2.2)) * 0.1);
      };
      arm.rotation.z = 0.42;
      break;
    }
    case "shield":
    default: {
      // a shield with a heart and a guiding lamp: safe to learn, free to play
      caption = "A shield with a heart, kept safe";
      const sh = new THREE.Shape();
      sh.moveTo(0, 1.3);
      sh.quadraticCurveTo(0.7, 1.0, 1.1, 1.05);
      sh.quadraticCurveTo(1.15, -0.4, 0, -1.3);
      sh.quadraticCurveTo(-1.15, -0.4, -1.1, 1.05);
      sh.quadraticCurveTo(-0.7, 1.0, 0, 1.3);
      const shield = mesh(ext(sh, 0.35, 0.1), base === "shield" ? PAL.blue : PAL.coral);
      const h = mesh(ext(heart(), 0.15, 0.04), PAL.white);
      h.scale.setScalar(0.42);
      h.position.z = 0.32;
      shield.add(h);
      floaty(shield, 0.12, 0.8);
      add(shield);
      const cr = mesh(ext(cross(), 0.18, 0.04), PAL.sun, 0.2);
      cr.scale.setScalar(0.42);
      cr.position.set(-1.9, -1.0, 0.2);
      add(cr);
      const st = mesh(ext(star(0.5, 0.22), 0.15, 0.04), PAL.sun, 0.3);
      st.position.set(1.8, 1.3, -0.2);
      st.userData.sway = 0.8;
      add(st);
      const c1 = cloud(0.7);
      c1.position.set(1.6, -1.4, -0.4);
      floaty(c1, 0.12, 0.6);
      add(c1);
      break;
    }
  }
  return { root, parts, tick, caption, ready };
}
