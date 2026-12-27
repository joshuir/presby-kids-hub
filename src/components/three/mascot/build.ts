import type * as T3 from "three";
import { DESIGNS, type Design, type Form, type Kind, type Piece, type Tint } from "./characters";
import { palette } from "./palette";
import { CALM, eyeMaterial, skinMaterial, type Face } from "./look";
import { C, E, field as fieldOf, hitFront, hitTop, R, sculpt, type Part, type V3 } from "./sculpt";

/**
 * Puts one sculpted character together as a rig ready to animate. The shapes come from `characters.ts`, the skin and
 * eyes from `look.ts`; this file only hangs the parts on joints.
 *
 * Every moving part is a joint with two nested groups: `idle` (driven every frame by the stage: breathing, looking,
 * wagging) and `act` (driven by GSAP for moods and reactions), so the two never fight over one property. The face is a
 * plain set of numbers (`rig.face`) that GSAP can glide between; `sync()` hands them to the shaders.
 */

export type { Kind } from "./characters";
export type { Face } from "./look";

export type Joint = { idle: T3.Group; act: T3.Group };

export type Rig = {
  root: T3.Group; // whole character (drag / drop / rotate)
  hips: Joint; // body bob, jumps, squash
  chest: Joint; // breathing, lean
  head: Joint; // look + nod / tilt
  armL: Joint; armR: Joint; // shoulders
  foreL: Joint; foreR: Joint; // elbows
  handL: T3.Group; handR: T3.Group; // where held items go
  legL: Joint; legR: Joint;
  tail: Joint | null;
  earL: Joint | null; earR: Joint | null;
  /** how far the arms hang away from the body at rest */
  armRest: number;
  /** extra turn for characters best seen from the side */
  turn: number;
  /** the expression, as numbers; change them and call sync() */
  face: Face;
  sync: () => void;
  /** pieces with a life of their own: wings that buzz, antennae, fins, the spout, the joey */
  live: { tag: string; side: number; o: T3.Object3D; y: number }[];
  /** the ministry scarf or badge (hidden when the child picks something for the neck) and the owl's glasses */
  scarf: T3.Object3D | null;
  specs: T3.Object3D | null;
  /** top of the head (hats), face (glasses), neck (bows) anchors for emoji outfits and accessories */
  anchors: { top: T3.Group; face: T3.Group; neck: T3.Group };
  hit: T3.Object3D[];
  height: number;
  form: Form;
  dispose: () => void;
};

export const KINDS = Object.keys(DESIGNS) as Kind[];
/** what makes each mascot itself, in a few words (used in the content manager) */
export const traitOf = (k: Kind) => DESIGNS[k](0xffffff, 0xffffff).trait;

type Opts = { color: string; accent?: string; small?: boolean };

const HEART: Part = { blobs: [E([0.036, 0.018, 0], [0.047, 0.047, 0.026], { m: true, k: 0.012 }), C([0.03, 0.0, 0], [0, -0.052, 0], 0.034, 0.012, { m: true, k: 0.02 })] };

export function buildMascot(THREE: typeof T3, kind: Kind, o: Opts): Rig {
  const [base, acc] = palette(kind, o.color, o.accent);
  const d: Design = (DESIGNS[kind] ?? DESIGNS.lion)(base, acc);
  const cell = o.small ? 0.046 : 0.03;
  const mats: T3.Material[] = [];
  const extraGeo: { dispose: () => void }[] = [];
  const skin = (t: Tint, face?: Design["face"]) => {
    const m = skinMaterial(THREE, { ...t, face });
    mats.push(m);
    return m;
  };
  const made = (key: string, part: Part, fine?: boolean) => sculpt(THREE, `${kind}-${key}`, part, fine ? (o.small ? 0.016 : 0.011) : key === "scarf" ? cell * 0.72 : cell);
  const joint = (parent: T3.Object3D, [x, y, z]: V3): Joint => {
    const idle = new THREE.Group(), act = new THREE.Group();
    idle.position.set(x, y, z);
    idle.add(act);
    parent.add(idle);
    return { idle, act };
  };
  const hit: T3.Object3D[] = [];
  const mesh = (key: string, part: Part, mat: T3.Material, side = 1, fine?: boolean) => {
    const m = new THREE.Mesh(made(key, part, fine).geo, mat);
    if (side < 0) m.scale.x = -1;
    hit.push(m);
    return m;
  };

  const root = new THREE.Group();
  root.name = `mascot-${kind}`;
  const hips = joint(root, [0, d.hipY, 0]);
  const chest = joint(hips.act, [0, 0, 0]);
  const head = joint(chest.act, d.neck);
  const swim = !d.head;

  // ----- body and head (each knows where the other is, for the soft shadow under the chin) -----
  const [nx, ny, nz] = d.neck;
  const headBall = d.head?.blobs.filter((b) => !b.sub).slice(0, 2) ?? [];
  const bodyPart: Part = swim ? d.body : { ...d.body, shade: shadeFrom(headBall, [-nx, -ny, -nz]) };
  const bodyMat = skin(d.tint, swim ? d.face : undefined);
  chest.act.add(mesh("body", bodyPart, bodyMat));
  const headTint = { ...d.tint, ...d.headTint };
  const faceMat = swim ? bodyMat : skin(headTint, d.face);
  if (d.head) head.act.add(mesh("head", { ...d.head, shade: shadeFrom(d.body.blobs.slice(0, 2), [nx, ny, nz]) }, faceMat));
  const faceOn = made(swim ? "body" : "head", swim ? bodyPart : d.head!).f;
  const faceRoot = head.act;

  // ----- eyes: glossy, sunk a little into the skin and turned to follow the curve of the face -----
  const eyeGeo = new THREE.SphereGeometry(1, o.small ? 20 : 36, o.small ? 14 : 26);
  extraGeo.push(eyeGeo);
  const eyeMats: T3.ShaderMaterial[] = [];
  for (const s of [-1, 1]) {
    const m = eyeMaterial(THREE, { skin: d.eye.skin, iris: d.eye.iris, side: s, big: d.eye.big, rim: d.eye.rim });
    mats.push(m);
    eyeMats.push(m);
    const e = new THREE.Mesh(eyeGeo, m);
    const [rx, ry] = d.eye.r;
    const z = hitFront(faceOn, d.eye.x, d.eye.y);
    const slope = (hitFront(faceOn, d.eye.x, d.eye.y - 0.05) - hitFront(faceOn, d.eye.x, d.eye.y + 0.05)) / 0.1;
    e.scale.set(rx, ry, rx * 0.5);
    e.position.set(s * d.eye.x, d.eye.y, z - rx * 0.24 + (d.eye.out ?? 0));
    e.rotation.set(-Math.atan(Math.max(-0.5, Math.min(0.5, slope))) * 0.8, s * (d.eye.turn ?? 0.24), 0, "YXZ");
    faceRoot.add(e);
  }

  // ----- nose, beak -----
  if (d.nose) {
    const n = d.nose, [w, h, t] = n.r;
    const nose = mesh("nose", { blobs: [E([w * 0.42, h * 0.16, 0], [w * 0.6, h * 0.7, t], { m: true, k: w * 0.6 }), E([0, -h * 0.45, 0], [w * 0.38, h * 0.55, t * 0.9], { k: w * 0.6 })] }, skin({ base: n.c, gloss: 0.9, grain: 0, fuzz: 0.25 }), 1, true);
    nose.position.set(0, n.y, hitFront(faceOn, 0, n.y) - t * 0.25 + (n.dz ?? 0));
    faceRoot.add(nose);
  }
  let jaw: T3.Group | null = null;
  if (d.beak) {
    const b = d.beak;
    const up = mesh("beak", b.upper, skin({ base: b.c, gloss: 0.55, grain: 0.04, fuzz: 0.25 }), 1, true);
    up.position.set(...b.at);
    jaw = new THREE.Group();
    jaw.position.set(b.at[0], b.at[1], b.at[2]);
    jaw.add(mesh("jaw", b.lower, skin({ base: b.c2 ?? b.c, gloss: 0.45, grain: 0.04, fuzz: 0.2 }), 1, true));
    faceRoot.add(up, jaw);
  }

  // ----- everything that rides on the head or the body -----
  const live: Rig["live"] = [];
  let specs: T3.Object3D | null = null;
  const place = (p: Piece, parent: T3.Object3D) => {
    if (p.tag === "specs") {
      specs = new THREE.Group();
      const m = skin(p.tint);
      const ring = new THREE.TorusGeometry(0.185, 0.02, 10, o.small ? 24 : 44), bar = new THREE.CapsuleGeometry(0.016, 0.05, 4, 8);
      extraGeo.push(ring, bar);
      for (const s of [-1, 1]) {
        const r = new THREE.Mesh(ring, m);
        r.position.set(s * 0.205, 0, 0);
        r.rotation.y = s * 0.2;
        specs.add(r);
      }
      const b = new THREE.Mesh(bar, m);
      b.rotation.z = Math.PI / 2;
      b.position.z = 0.03;
      specs.add(b);
      // the arms, tucked back into the feathers
      const temple = new THREE.CapsuleGeometry(0.014, 0.3, 4, 8);
      extraGeo.push(temple);
      for (const s of [-1, 1]) {
        const a = new THREE.Mesh(temple, m);
        a.rotation.set(Math.PI / 2, 0, s * -0.12);
        a.position.set(s * 0.4, 0.02, -0.2);
        specs.add(a);
      }
      specs.position.set(...p.at);
      parent.add(specs);
      return;
    }
    const m = skin(p.tint);
    for (const s of p.mirror ? [-1, 1] : [1]) {
      const g = new THREE.Group();
      g.position.set(s * p.at[0], p.at[1], p.at[2]);
      if (p.rot) g.rotation.set(...p.rot);
      g.add(mesh(p.key, p.part, m, s, p.fine));
      parent.add(g);
      if (p.tag) live.push({ tag: p.tag, side: s, o: g, y: p.at[1] });
    }
  };
  d.onHead?.forEach((p) => place(p, faceRoot));
  d.onBody?.forEach((p) => place(p, chest.act));

  // ----- ears, arms, legs, tail -----
  const pair = <X,>(f: (s: 1 | -1) => X): [X, X] => [f(-1), f(1)];
  let earL: Joint | null = null, earR: Joint | null = null;
  if (d.ear) {
    const m = skin({ ...headTint, ...d.ear.tint });
    [earL, earR] = pair((s) => {
      const j = joint(faceRoot, [s * d.ear!.at[0], d.ear!.at[1], d.ear!.at[2]]);
      j.act.add(s < 0 && d.ear!.partL ? mesh("earL", d.ear!.partL, m, -1) : mesh("ear", d.ear!.part, m, s));
      return j;
    });
  }
  const armM = skin({ ...d.tint, ...d.arm.tint });
  const arms = pair((s) => {
    const a = d.arm, sh = joint(chest.act, [s * a.at[0], a.at[1], a.at[2]]);
    sh.act.add(mesh("upper", a.upper, armM, s));
    const fore = joint(sh.act, [s * a.elbow[0], a.elbow[1], a.elbow[2]]);
    if (a.fore) fore.act.add(mesh("fore", a.fore, armM, s));
    const hand = new THREE.Group();
    hand.position.set(s * a.hand[0], a.hand[1], a.hand[2]);
    fore.act.add(hand);
    sh.idle.rotation.z = s * a.rest;
    return { sh, fore, hand };
  });
  const legM = d.leg ? skin({ ...d.tint, dark: d.tint.base, ...d.leg.tint }) : null;
  const legs = pair((s) => {
    const j = joint(hips.act, d.leg ? [s * d.leg.at[0], d.leg.at[1], d.leg.at[2]] : [s * 0.2, 0, 0]);
    if (d.leg) j.act.add(mesh("leg", d.leg.part, legM!, s));
    return j;
  });
  let tail: Joint | null = null;
  if (d.tail) {
    tail = joint(hips.act, d.tail.at);
    tail.act.add(mesh("tail", d.tail.part, skin({ ...d.tint, ...d.tail.tint })));
  }

  // ----- the Sunday-school scarf with its yellow heart (sun yellow on the blue friends) -----
  let scarf: T3.Object3D | null = null;
  let scarfZ = 0.4;
  const blueish = ((base >> 16) & 255) < 110 && (base & 255) > 190;
  const cloth = blueish ? 0xffc53d : 0x2563eb, heartC = blueish ? 0x2563eb : 0xffc53d;
  if (d.scarf) {
    const g = new THREE.Group(), t = d.scarf.thick;
    // wrapped around the neck as it really is: measured to the side and to the front
    const bf = made("body", bodyPart).f, hf = faceOn, cz = d.scarf.z ?? 0, sy = d.scarf.y;
    const solid = (x: number, y: number, z: number) => Math.min(bf(x, y, z), hf(x - nx, y - ny, z - nz));
    const reach = (dx: number, dz: number) => {
      let r = 0.9;
      for (let i = 0; i < 50 && r > 0.05; i++) {
        const v = solid(dx * r, sy, cz + dz * r);
        if (v < 0.002) break;
        r -= v * 0.8;
      }
      return r;
    };
    const rx = Math.max(d.scarf.r * 0.8, reach(1, 0)), rz = Math.min(rx * 1.12, Math.max(d.scarf.r * 0.7, reach(0, 1)));
    const s = { r: rx + t * 0.1, sz: rz / rx, y: sy, z: cz, thick: t }, z0 = (s.r + t * 0.4) * s.sz;
    const part: Part = {
      blobs: [
        R([0, 0, 0], s.r, t, s.sz),
        E([0.1, -0.015, z0], [t * 0.95, t * 0.9, t * 0.85], { k: 0.03 }),
        C([0.1, -0.05, z0 + 0.012], [0.04, -0.24, z0 + 0.065], t * 0.55, t * 0.85, { k: 0.03 }),
        C([0.12, -0.05, z0 + 0.0], [0.22, -0.2, z0 + 0.03], t * 0.5, t * 0.75, { k: 0.025 }),
      ],
      bump: (x, y, z) => Math.sin(Math.atan2(z, x) * 9 + y * 26) * 0.006,
      paint: (x, y) => [Math.abs(y + 0.21 - (x - 0.1) * 0.12) - 0.013, 9, 9],
    };
    g.add(mesh("scarf", part, skin({ base: cloth, acc: 0xffffff, grain: 0.14, grainDir: [90, 90, 20], fuzz: 0.4 })));
    const h = mesh("heart", HEART, skin({ base: heartC, gloss: 0.7, grain: 0, fuzz: 0.4 }), 1, true);
    h.position.set(0.1, -0.005, z0 + t * 0.92);
    h.scale.setScalar(0.92);
    g.add(h);
    g.position.set(0, s.y, s.z);
    scarfZ = z0 + t + s.z;
    chest.act.add(g);
    scarf = g;
  } else if (d.badge) {
    // no neck: the same heart as a badge
    const b = d.badge, g = new THREE.Group();
    g.add(mesh("pin", { blobs: [E([0, 0, 0], [0.098, 0.098, 0.03])] }, skin({ base: cloth, gloss: 0.6, grain: 0, fuzz: 0.4 }), 1, true));
    const h = mesh("heart", HEART, skin({ base: heartC, gloss: 0.7, grain: 0, fuzz: 0.4 }), 1, true);
    h.position.z = 0.02;
    g.add(h);
    const bf = made("body", bodyPart).f, z = hitFront(bf, b.at[0], b.at[1]), e = 0.03, [bx, by] = b.at;
    const n = new THREE.Vector3(bf(bx + e, by, z) - bf(bx - e, by, z), bf(bx, by + e, z) - bf(bx, by - e, z), bf(bx, by, z + e) - bf(bx, by, z - e)).normalize();
    g.position.set(bx, by, z).addScaledVector(n, 0.012);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    chest.act.add(g);
    scarf = g;
  }

  // ----- anchors for outfits, measured on the real surface -----
  const top = new THREE.Group();
  const topY = hitTop(faceOn);
  top.position.set(0, topY - 0.02, 0);
  const faceA = new THREE.Group();
  faceA.position.set(0, d.eye.y, hitFront(faceOn, 0, d.eye.y) + 0.12);
  faceRoot.add(top, faceA);
  const neckA = new THREE.Group();
  if (d.scarf) neckA.position.set(0, d.scarf.y - 0.05, scarfZ + 0.06);
  else neckA.position.set(0, swim ? -0.34 : 0.4, hitFront(made("body", bodyPart).f, 0, swim ? -0.34 : 0.4) + 0.06);
  chest.act.add(neckA);

  const face: Face = { ...CALM };
  const sync = () => {
    const f = face;
    const u = faceMat.uniforms;
    u.uM.value.set(f.mw, f.curve, f.open, f.blush);
    u.uB.value.set(f.browL, f.browR, f.browY, 0);
    for (const m of eyeMats) {
      m.uniforms.uE.value.set(m === eyeMats[1] ? Math.max(f.lid, f.wink) : f.lid, f.joy, f.droop, 0);
      m.uniforms.uLook.value.set(f.lookX, f.lookY);
    }
    if (jaw) jaw.rotation.x = 0.04 + f.open * 0.5;
  };
  // brows and mouth stay readable on a dark coat
  if ((base >> 16 & 255) + (base >> 8 & 255) + (base & 255) < 300) faceMat.uniforms.cLine.value.set(0x151a2c);
  sync();

  return {
    root, hips, chest, head,
    armL: arms[0].sh, armR: arms[1].sh, foreL: arms[0].fore, foreR: arms[1].fore, handL: arms[0].hand, handR: arms[1].hand,
    legL: legs[0], legR: legs[1], tail, earL, earR,
    armRest: d.arm.rest, turn: d.turn ?? 0, face, sync, live, scarf, specs,
    anchors: { top, face: faceA, neck: neckA },
    hit,
    height: d.hipY + d.neck[1] + topY,
    form: d.form,
    // the sculpted shapes are shared by every copy of a mascot and stay; only this copy's paint goes
    dispose: () => [...mats, ...extraGeo].forEach((x) => x.dispose()),
  };
}

function shadeFrom(blobs: Part["blobs"], [dx, dy, dz]: V3) {
  const f = fieldOf(blobs);
  return (x: number, y: number, z: number) => f(x + dx, y + dy, z + dz);
}

/** Emoji drawn into a texture, for outfits (hat / glasses / bow / held item). */
export function emojiSprite(THREE: typeof T3, e: string, size = 0.5) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  g.font = '104px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(e, 64, 72);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
  sp.scale.set(size, size, size);
  return sp;
}

/** The ready-made hats from the games (crown / cap / bow / star / halo) in 3D. */
export function accessoryMesh(THREE: typeof T3, a: string) {
  const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const m = (c: number, e = 0) => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, emissive: e ? c : 0, emissiveIntensity: e });
  const g = new THREE.Group();
  if (a === "crown") {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.14, 20, 1, true), m(0xffc53d));
    band.material.side = THREE.DoubleSide;
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a2 = (i / 5) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), m(0xffc53d));
      sp.position.set(Math.sin(a2) * 0.26, 0.14, Math.cos(a2) * 0.26);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), m(i % 2 ? 0xef4444 : 0x2563eb));
      gem.position.set(Math.sin(a2) * 0.28, 0, Math.cos(a2) * 0.28);
      g.add(sp, gem);
    }
  } else if (a === "cap") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m(0x2563eb));
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), m(0x1d4ed8));
    brim.position.set(0, 0.02, 0.18);
    brim.scale.z = 1.2;
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), m(0xffc53d));
    btn.position.y = 0.33;
    g.add(dome, brim, btn);
    g.position.y = -0.12;
  } else if (a === "bow") {
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 12), m(0xff7a59));
      loop.rotation.z = (s * Math.PI) / 2;
      loop.position.x = s * 0.12;
      g.add(loop);
    }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), m(0xe25536)));
    g.position.set(0.2, -0.05, 0.05);
  } else if (a === "star") {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.08 : 0.2;
      const t = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i) s.lineTo(Math.cos(t) * r, Math.sin(t) * r);
      else s.moveTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    const st = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), m(0xffc53d, 0.25));
    st.position.y = 0.16;
    g.add(st);
  } else if (a === "halo") {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 10, 32), m(0xffe08a, 0.5));
    h.rotation.x = Math.PI / 2;
    h.position.y = 0.26;
    g.add(h);
  }
  return g;
}
