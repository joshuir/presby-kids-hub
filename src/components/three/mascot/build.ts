import type * as T3 from "three";

/**
 * 3D mascots built from code (no model downloads): toon-shaded, picture-book style, with real anatomy —
 * a torso, a head on a neck, two-part arms ending in hands (fingers for primates, paws, wings, fins or flippers),
 * legs ending in feet (paws, hooves, long kangaroo feet, bird feet, webbed feet) and a tail, plus each animal's
 * own features (mane, ossicones, horns, beak, shell, pouch…).
 *
 * Every moving part is a joint with two nested groups: `idle` (driven every frame by the stage: breathing, blinking,
 * looking, wagging) and `act` (driven by GSAP for moods and reactions), so the two never fight over one property.
 */

export type Kind =
  | "lamb" | "lion" | "owl" | "bear" | "dove" | "fox" | "bird" | "whale" | "fish" | "bee" | "turtle" | "bunny"
  | "giraffe" | "kangaroo" | "monkey" | "zebra" | "crocodile" | "crow" | "parrot";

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
  eyes: T3.Group[]; // scaled on Y to blink
  pupils: T3.Group[]; // moved to look around
  browL: T3.Object3D; browR: T3.Object3D;
  mouths: { smile: T3.Object3D; open: T3.Object3D; sad: T3.Object3D; o: T3.Object3D };
  /** top of the head (hats), face (glasses), neck (bows) anchors for emoji outfits and accessories */
  anchors: { top: T3.Group; face: T3.Group; neck: T3.Group };
  /** meshes that count as "the mascot" for picking up */
  hit: T3.Object3D[];
  height: number;
  form: Form;
  dispose: () => void;
};

type Form = "mammal" | "bird" | "swim" | "insect" | "reptile";
type Spec = {
  form: Form;
  ears?: "round" | "pointy" | "long" | "droopy" | "side" | "tufts" | "none";
  snout?: "none" | "small" | "muzzle" | "long" | "beak" | "hooked" | "croc";
  tail?: "none" | "stub" | "long" | "bushy" | "tuft" | "curl" | "thick" | "fan" | "fin" | "fluke" | "stinger";
  hands?: "fingers" | "paws" | "wings" | "fins" | "flippers";
  feet?: "paws" | "hooves" | "long" | "bird" | "webbed" | "none";
  pattern?: "stripes" | "spots" | "bands" | "scales" | "wool" | "none";
  extras?: ("mane" | "ossicones" | "mohawk" | "antennae" | "shell" | "crest" | "pouch" | "spikes" | "blowhole" | "dorsal" | "facemask" | "ridge" | "beewings" | "tuft")[];
  neck?: number; // extra neck length
  legLen?: number;
};

export const SPECS: Record<Kind, Spec> = {
  lamb: { form: "mammal", ears: "side", snout: "small", tail: "stub", hands: "paws", feet: "hooves", pattern: "wool", extras: ["tuft"] },
  lion: { form: "mammal", ears: "round", snout: "muzzle", tail: "tuft", hands: "paws", feet: "paws", extras: ["mane"] },
  owl: { form: "bird", ears: "tufts", snout: "beak", tail: "fan", hands: "wings", feet: "bird" },
  bear: { form: "mammal", ears: "round", snout: "muzzle", tail: "stub", hands: "paws", feet: "paws" },
  dove: { form: "bird", ears: "none", snout: "beak", tail: "fan", hands: "wings", feet: "bird" },
  fox: { form: "mammal", ears: "pointy", snout: "long", tail: "bushy", hands: "paws", feet: "paws" },
  bird: { form: "bird", ears: "none", snout: "beak", tail: "fan", hands: "wings", feet: "bird", extras: ["crest"] },
  whale: { form: "swim", ears: "none", snout: "none", tail: "fluke", hands: "fins", feet: "none", extras: ["blowhole"] },
  fish: { form: "swim", ears: "none", snout: "none", tail: "fin", hands: "fins", feet: "none", pattern: "scales", extras: ["dorsal"] },
  bee: { form: "insect", ears: "none", snout: "none", tail: "stinger", hands: "paws", feet: "paws", pattern: "bands", extras: ["antennae", "beewings"] },
  turtle: { form: "reptile", ears: "none", snout: "small", tail: "stub", hands: "flippers", feet: "webbed", extras: ["shell"] },
  bunny: { form: "mammal", ears: "long", snout: "small", tail: "stub", hands: "paws", feet: "long" },
  giraffe: { form: "mammal", ears: "side", snout: "muzzle", tail: "tuft", hands: "paws", feet: "hooves", pattern: "spots", extras: ["ossicones"], neck: 0.32, legLen: 0.12 },
  kangaroo: { form: "mammal", ears: "long", snout: "muzzle", tail: "thick", hands: "fingers", feet: "long", extras: ["pouch"], legLen: 0.05 },
  monkey: { form: "mammal", ears: "round", snout: "muzzle", tail: "curl", hands: "fingers", feet: "paws", extras: ["facemask"] },
  zebra: { form: "mammal", ears: "pointy", snout: "muzzle", tail: "tuft", hands: "paws", feet: "hooves", pattern: "stripes", extras: ["mohawk"], legLen: 0.06 },
  crocodile: { form: "reptile", ears: "none", snout: "croc", tail: "thick", hands: "paws", feet: "webbed", pattern: "scales", extras: ["ridge"] },
  crow: { form: "bird", ears: "none", snout: "beak", tail: "fan", hands: "wings", feet: "bird", extras: ["crest"] },
  parrot: { form: "bird", ears: "none", snout: "hooked", tail: "long", hands: "wings", feet: "bird", extras: ["crest"] },
};

export const KINDS = Object.keys(SPECS) as Kind[];

type Opts = { color: string; accent?: string; small?: boolean };

const hex = (c: string) => parseInt(c.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
const shade = (c: number, k: number) => {
  // k > 0 lightens towards white, k < 0 darkens towards black
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return (f(r) << 16) | (f(g) << 8) | f(b);
};
const isLight = (c: number) => (((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114) > 186;

export function buildMascot(THREE: typeof T3, kind: Kind, o: Opts): Rig {
  const spec = SPECS[kind] ?? SPECS.lion;
  const seg = o.small ? 14 : 24;
  const disposables: { dispose: () => void }[] = [];
  const keep = <X extends { dispose: () => void }>(x: X) => (disposables.push(x), x);

  const ramp = keep(new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat));
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  const mats = new Map<string, T3.Material>();
  const mat = (c: number, map?: T3.Texture, extra?: Partial<T3.MeshToonMaterialParameters>) => {
    const k = `${c}-${map?.uuid ?? ""}-${extra ? JSON.stringify(extra) : ""}`;
    if (!mats.has(k)) mats.set(k, keep(new THREE.MeshToonMaterial({ color: map ? 0xffffff : c, map: map ?? null, gradientMap: ramp, ...extra })));
    return mats.get(k)!;
  };
  const geo = <G extends T3.BufferGeometry>(g: G) => keep(g);
  const sphere = (r: number, c: number | T3.Material, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75))), typeof c === "number" ? mat(c) : c);
    m.scale.set(sx, sy, sz);
    return m;
  };
  const capsule = (r: number, len: number, c: number | T3.Material) => new THREE.Mesh(geo(new THREE.CapsuleGeometry(r, len, 6, Math.max(8, seg - 6))), typeof c === "number" ? mat(c) : c);
  const cone = (r: number, h: number, c: number, s = seg) => new THREE.Mesh(geo(new THREE.ConeGeometry(r, h, s)), mat(c));
  const joint = (parent: T3.Object3D, x: number, y: number, z: number): Joint => {
    const idle = new THREE.Group();
    const act = new THREE.Group();
    idle.position.set(x, y, z);
    idle.add(act);
    parent.add(idle);
    return { idle, act };
  };

  const base = hex(o.color || "#F59E0B");
  const acc = hex(o.accent || "") || shade(base, 0.55);
  const dark = shade(base, isLight(base) ? -0.45 : -0.38);
  const ink = 0x0b1530;
  const pink = 0xfb7185;
  const swim = spec.form === "swim";
  const bird = spec.form === "bird";

  // ----- surface patterns painted on a texture (spherical UVs: u around, v up) -----
  const patternTex = (() => {
    if (!spec.pattern || spec.pattern === "none" || typeof document === "undefined") return undefined;
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 128;
    const g = cv.getContext("2d")!;
    const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
    g.fillStyle = css(base);
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = css(spec.pattern === "bands" ? 0x1f1a17 : spec.pattern === "stripes" ? 0x14171f : dark);
    if (spec.pattern === "stripes") {
      for (let i = 0; i < 14; i++) {
        const x = (i / 14) * 256;
        g.beginPath();
        g.moveTo(x, 0);
        for (let y = 0; y <= 128; y += 8) g.lineTo(x + Math.sin(y / 18 + i) * 6, y);
        g.lineTo(x + 8, 128);
        for (let y = 128; y >= 0; y -= 8) g.lineTo(x + 8 + Math.sin(y / 18 + i) * 6, y);
        g.fill();
      }
    } else if (spec.pattern === "bands") {
      for (const y of [30, 58, 86]) g.fillRect(0, y, 256, 13);
    } else if (spec.pattern === "spots") {
      let s = 7;
      const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      for (let i = 0; i < 26; i++) {
        const x = rnd() * 256, y = 10 + rnd() * 108, r = 7 + rnd() * 8;
        g.beginPath();
        for (let a = 0; a < 6; a++) g.lineTo(x + Math.cos(a) * r * (0.8 + rnd() * 0.4), y + Math.sin(a) * r * (0.8 + rnd() * 0.4));
        g.fill();
      }
    } else if (spec.pattern === "scales") {
      g.strokeStyle = css(shade(base, -0.22));
      g.lineWidth = 2;
      for (let y = 8; y < 128; y += 12) for (let x = (y / 12) % 2 ? 0 : 8; x < 256; x += 16) { g.beginPath(); g.arc(x, y, 7, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); }
    } else if (spec.pattern === "wool") {
      g.fillStyle = css(shade(base, -0.06));
      for (let y = 6; y < 128; y += 14) for (let x = (y / 14) % 2 ? 0 : 9; x < 256; x += 18) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
    }
    const t = keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  })();
  const skin = patternTex ? mat(base, patternTex) : mat(base);

  const root = new THREE.Group();
  root.name = `mascot-${kind}`;
  const hit: T3.Object3D[] = [];

  // ----- proportions -----
  const legLen = swim ? 0 : 0.34 + (spec.legLen ?? 0);
  const hipY = swim ? 0.62 : legLen + 0.16;
  const torsoR = swim ? 0.62 : 0.5;
  const hips = joint(root, 0, hipY, 0);
  const chest = joint(hips.act, 0, 0, 0);

  // torso
  const torso = sphere(torsoR, skin, swim ? 1.25 : 1, swim ? 0.95 : 1.08, swim ? 1 : 0.92);
  torso.position.y = swim ? 0.05 : 0.42;
  chest.act.add(torso);
  hit.push(torso);
  // belly patch
  if (spec.form !== "insect" && !spec.extras?.includes("shell")) {
    const belly = sphere(torsoR * 0.72, bird ? shade(acc, 0.15) : acc, swim ? 1.3 : 1, swim ? 0.7 : 1, 0.5);
    belly.position.set(0, swim ? -0.12 : 0.34, torsoR * 0.62);
    chest.act.add(belly);
  }
  if (spec.extras?.includes("pouch")) {
    const pouch = sphere(0.24, shade(acc, -0.08), 1.2, 0.8, 0.5);
    pouch.position.set(0, 0.18, torsoR * 0.82);
    chest.act.add(pouch);
    // a joey peeking out
    const joey = new THREE.Group();
    joey.position.set(0, 0.32, torsoR * 0.9);
    const jh = sphere(0.11, base);
    joey.add(jh);
    for (const s of [-1, 1]) {
      const je = sphere(0.04, base, 0.6, 1.6, 0.6);
      je.position.set(s * 0.06, 0.12, 0);
      joey.add(je);
      const eye = sphere(0.018, ink);
      eye.position.set(s * 0.04, 0.02, 0.095);
      joey.add(eye);
    }
    joey.userData.bob = true;
    chest.act.add(joey);
    root.userData.joey = joey;
  }
  if (spec.extras?.includes("shell")) {
    const shell = sphere(0.62, shade(acc, -0.35), 1.05, 0.95, 0.9);
    shell.position.set(0, 0.42, -0.18);
    chest.act.add(shell);
    const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.58, 0.07, 10, seg)), mat(shade(acc, -0.2)));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.2, -0.12);
    rim.scale.set(1, 0.9, 1);
    chest.act.add(rim);
    // hex plates
    for (const [x, y] of [[0, 0.78], [-0.36, 0.5], [0.36, 0.5], [-0.2, 0.18], [0.2, 0.18]] as const) {
      const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 6)), mat(shade(acc, -0.15)));
      p.position.set(x, y, -0.62);
      p.rotation.x = Math.PI / 2;
      chest.act.add(p);
    }
    const belly = sphere(0.4, acc, 1, 1.05, 0.4);
    belly.position.set(0, 0.36, 0.36);
    chest.act.add(belly);
  }

  // ----- head on a neck -----
  const neckLen = (spec.neck ?? 0) + (swim ? 0 : 0.12);
  if (spec.neck) {
    const nk = capsule(0.16, spec.neck + 0.15, skin);
    nk.position.set(0, 0.9 + spec.neck / 2, 0.02);
    chest.act.add(nk);
    hit.push(nk);
  }
  const headR = swim ? 0 : spec.form === "insect" ? 0.5 : 0.56;
  const head = joint(chest.act, 0, swim ? 0.1 : 0.88 + neckLen, swim ? 0.08 : 0.02);
  const face = new THREE.Group(); // features live here so swimmers can use the torso as their head
  head.act.add(face);
  if (!swim) {
    const hd = sphere(headR, skin, 1.04, 0.96, 0.96);
    hd.position.y = headR * 0.82;
    face.add(hd);
    hit.push(hd);
  }
  const hy = swim ? 0.08 : headR * 0.82; // face centre height in head space
  const fz = swim ? torsoR * 0.86 : headR * 0.9; // face surface depth

  // muzzle / snout / beak
  let mouthY = hy - 0.2, mouthZ = fz + 0.02;
  const snout = spec.snout ?? "none";
  if (snout === "muzzle" || snout === "small" || snout === "long") {
    const m = sphere(snout === "small" ? 0.16 : 0.22, kind === "fox" ? 0xffffff : acc, snout === "long" ? 1 : 1.15, 0.8, snout === "long" ? 1.5 : 0.8);
    m.position.set(0, hy - 0.16, fz - (snout === "long" ? 0.02 : 0.06));
    face.add(m);
    const nose = sphere(snout === "small" ? 0.05 : 0.07, kind === "zebra" ? 0x111827 : 0x3b2316, 1.3, 0.9, 1);
    nose.position.set(0, hy - 0.08, fz + (snout === "long" ? 0.3 : 0.1));
    face.add(nose);
    mouthY = hy - 0.26;
    mouthZ = fz + (snout === "long" ? 0.2 : 0.11);
  } else if (snout === "croc") {
    const top = sphere(0.3, shade(base, 0.12), 1.2, 0.55, 1.4);
    top.position.set(0, hy - 0.12, fz + 0.1);
    face.add(top);
    for (const s of [-1, 1]) {
      const n = sphere(0.035, ink);
      n.position.set(s * 0.09, hy - 0.02, fz + 0.48);
      face.add(n);
    }
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      const tooth = cone(0.03, 0.07, 0xffffff, 6);
      tooth.rotation.x = Math.PI;
      tooth.position.set(i * 0.1, hy - 0.27, fz + 0.32 - Math.abs(i) * 0.05);
      face.add(tooth);
    }
    mouthY = hy - 0.24;
    mouthZ = fz + 0.36;
  } else if (snout === "beak" || snout === "hooked") {
    const beakC = kind === "crow" ? 0x64748b : kind === "parrot" ? 0x2b2b2b : 0xf59e0b;
    const b = cone(0.11, snout === "hooked" ? 0.28 : 0.24, beakC);
    b.rotation.x = Math.PI / 2 + (snout === "hooked" ? 0.55 : 0.1);
    b.position.set(0, hy - 0.12, fz + 0.1);
    face.add(b);
    if (snout === "hooked") {
      const lower = cone(0.07, 0.12, shade(beakC, 0.25));
      lower.rotation.x = Math.PI / 2 - 0.3;
      lower.position.set(0, hy - 0.22, fz + 0.04);
      face.add(lower);
      // the parrot's pale face patch
      for (const s of [-1, 1]) {
        const p = sphere(0.16, 0xfaf7f2, 1, 1.2, 0.4);
        p.position.set(s * 0.2, hy + 0.02, fz - 0.06);
        face.add(p);
      }
    }
    mouthY = hy - 0.3;
  }

  // eyes, pupils with shine, lids by scaling, brows
  const eyes: T3.Group[] = [];
  const pupils: T3.Group[] = [];
  const eyeX = swim ? 0.26 : spec.form === "insect" ? 0.2 : 0.2;
  const eyeR = spec.form === "insect" ? 0.14 : kind === "owl" ? 0.15 : 0.12;
  for (const s of [-1, 1]) {
    if (kind === "owl") {
      const disc = sphere(0.22, shade(acc, 0.35), 1, 1, 0.25);
      disc.position.set(s * eyeX * 1.05, hy + 0.06, fz - 0.03);
      face.add(disc);
    }
    if (spec.extras?.includes("facemask")) {
      const mask = sphere(0.19, acc, 1, 1.1, 0.35);
      mask.position.set(s * 0.16, hy + 0.04, fz - 0.06);
      face.add(mask);
    }
    const eye = new THREE.Group();
    eye.position.set(s * eyeX, hy + 0.06, fz - 0.02);
    face.add(eye);
    const white = sphere(eyeR, 0xffffff, 1, 1.15, 0.6);
    eye.add(white);
    const pupil = new THREE.Group();
    pupil.position.z = eyeR * 0.5;
    eye.add(pupil);
    const p = sphere(eyeR * 0.62, ink, 1, 1.12, 0.5);
    pupil.add(p);
    const shine = sphere(eyeR * 0.22, 0xffffff, 1, 1, 0.4);
    shine.position.set(eyeR * 0.22, eyeR * 0.26, eyeR * 0.2);
    pupil.add(shine);
    eyes.push(eye);
    pupils.push(pupil);
  }
  const brow = (s: number) => {
    const b = capsule(0.025, 0.11, kind === "crow" ? 0x94a3b8 : shade(dark, -0.25));
    b.rotation.z = Math.PI / 2;
    b.position.set(s * eyeX, hy + 0.26, fz - 0.02);
    face.add(b);
    return b;
  };
  const browL = brow(-1);
  const browR = brow(1);
  // cheeks
  if (!bird || kind === "parrot")
    for (const s of [-1, 1]) {
      const c = sphere(0.07, mat(pink, undefined, { transparent: true, opacity: 0.55 }) as T3.Material, 1.4, 0.8, 0.3);
      c.position.set(s * (eyeX + 0.13), hy - 0.12, fz - 0.06);
      face.add(c);
    }

  // mouths (one visible at a time)
  const mouthMat = mat(0x5b1a1a);
  const smile = new THREE.Mesh(geo(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI)), mouthMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, mouthY + 0.05, mouthZ);
  const open = sphere(0.085, mouthMat, 1.1, 0.9, 0.45);
  open.position.set(0, mouthY, mouthZ);
  const tongue = sphere(0.045, pink, 1.2, 0.6, 0.5);
  tongue.position.set(0, -0.04, 0.02);
  open.add(tongue);
  const sad = new THREE.Mesh(geo(new THREE.TorusGeometry(0.07, 0.018, 8, 16, Math.PI)), mouthMat);
  sad.position.set(0, mouthY - 0.02, mouthZ);
  const oh = sphere(0.045, mouthMat, 1, 1.2, 0.5);
  oh.position.set(0, mouthY - 0.01, mouthZ);
  const mouthGroup = new THREE.Group();
  mouthGroup.add(smile, open, sad, oh);
  open.visible = sad.visible = oh.visible = false;
  if (bird) mouthGroup.visible = false; // birds talk with their beaks
  face.add(mouthGroup);

  // ----- ears and head extras -----
  let earL: Joint | null = null, earR: Joint | null = null;
  const earsY = hy + headR * 0.55;
  const mkEar = (s: number) => {
    const j = joint(face, s * (headR * 0.62), earsY, 0);
    const e = spec.ears;
    if (e === "round") {
      const out = sphere(0.17, base, 1, 1, 0.5);
      const inn = sphere(0.1, acc, 1, 1, 0.4);
      inn.position.z = 0.05;
      j.act.add(out, inn);
    } else if (e === "pointy") {
      const out = cone(0.15, 0.34, base);
      out.position.y = 0.12;
      out.rotation.z = -s * 0.25;
      const inn = cone(0.08, 0.2, kind === "zebra" ? 0x111827 : acc);
      inn.position.set(0, 0.1, 0.06);
      inn.rotation.z = -s * 0.25;
      j.act.add(out, inn);
    } else if (e === "long") {
      const out = capsule(0.09, 0.42, base);
      out.position.y = 0.3;
      out.rotation.z = -s * 0.12;
      const inn = capsule(0.05, 0.34, acc);
      inn.position.set(0, 0.3, 0.055);
      inn.rotation.z = -s * 0.12;
      j.act.add(out, inn);
    } else if (e === "side") {
      j.idle.position.set(s * (headR * 0.92), hy + 0.12, 0);
      const out = capsule(0.07, 0.2, kind === "lamb" ? acc : base);
      out.rotation.z = s * (Math.PI / 2 - 0.35);
      out.position.x = s * 0.1;
      j.act.add(out);
    } else if (e === "tufts") {
      const t = cone(0.09, 0.24, shade(base, -0.1));
      t.position.y = 0.06;
      t.rotation.z = -s * 0.4;
      j.act.add(t);
    }
    return j;
  };
  if (spec.ears && spec.ears !== "none") {
    earL = mkEar(-1);
    earR = mkEar(1);
  }
  const top = new THREE.Group();
  top.position.set(0, swim ? 0.66 : hy + headR * 0.95, 0);
  face.add(top);
  for (const x of spec.extras ?? []) {
    if (x === "mane") {
      const ring = new THREE.Group();
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const b = sphere(0.19, shade(base, -0.28));
        b.position.set(Math.cos(a) * 0.55, hy + Math.sin(a) * 0.53, -0.12);
        ring.add(b);
      }
      face.add(ring);
    } else if (x === "ossicones") {
      for (const s of [-1, 1]) {
        const st = capsule(0.04, 0.22, shade(base, -0.35));
        st.position.set(s * 0.17, hy + headR + 0.08, -0.02);
        st.rotation.z = -s * 0.15;
        const knob = sphere(0.075, shade(base, -0.5));
        knob.position.set(s * 0.2, hy + headR + 0.23, -0.02);
        face.add(st, knob);
      }
    } else if (x === "mohawk") {
      for (let i = 0; i < 6; i++) {
        const sp = cone(0.07, 0.2, i % 2 ? 0x111827 : 0xf8fafc, 8);
        sp.position.set(0, hy + headR * 0.98 - i * 0.02, 0.18 - i * 0.12);
        sp.rotation.x = -0.3 - i * 0.18;
        face.add(sp);
      }
    } else if (x === "antennae") {
      for (const s of [-1, 1]) {
        const a = capsule(0.018, 0.3, 0x1f1a17);
        a.position.set(s * 0.17, hy + headR + 0.12, 0.02);
        a.rotation.z = -s * 0.35;
        const tip = sphere(0.055, 0x1f1a17);
        tip.position.set(s * 0.25, hy + headR + 0.28, 0.02);
        face.add(a, tip);
      }
    } else if (x === "crest") {
      for (let i = 0; i < 3; i++) {
        const f = sphere(0.07, kind === "parrot" ? 0xfacc15 : shade(base, -0.2), 0.6, 2.2, 0.6);
        f.position.set((i - 1) * 0.07, hy + headR + 0.08, -0.05 - i * 0.04);
        f.rotation.x = -0.4;
        f.rotation.z = (i - 1) * -0.35;
        face.add(f);
      }
    } else if (x === "tuft") {
      for (let i = 0; i < 4; i++) {
        const w = sphere(0.12, acc);
        w.position.set((i - 1.5) * 0.12, hy + headR * 0.9, 0.12 - Math.abs(i - 1.5) * 0.05);
        face.add(w);
      }
    } else if (x === "blowhole") {
      const b = sphere(0.05, ink);
      b.position.set(0, 0.64, -0.05);
      face.add(b);
      root.userData.spout = top;
    } else if (x === "dorsal") {
      const d = cone(0.18, 0.4, shade(base, -0.15), 3);
      d.position.set(0, 0.7, -0.1);
      d.scale.z = 0.25;
      d.rotation.x = -0.4;
      chest.act.add(d);
    } else if (x === "ridge") {
      for (let i = 0; i < 6; i++) {
        const r = cone(0.07, 0.14, shade(base, -0.2), 4);
        r.position.set(0, (i < 2 ? hy + headR * 0.95 - i * 0.12 : 0.92 - (i - 2) * 0.2), i < 2 ? -0.1 - i * 0.18 : -0.42);
        (i < 2 ? face : chest.act).add(r);
      }
    } else if (x === "beewings") {
      for (const s of [-1, 1]) {
        const w = sphere(0.3, mat(0xe0f2fe, undefined, { transparent: true, opacity: 0.7 }) as T3.Material, 1, 0.55, 0.08);
        w.position.set(s * 0.42, 0.85, -0.32);
        w.rotation.z = s * 0.5;
        w.userData.buzz = s;
        chest.act.add(w);
      }
    } else if (x === "spikes") {
      /* reserved */
    }
  }

  // ----- arms: shoulder → upper arm → elbow → forearm → hand -----
  const shoulderY = swim ? -0.02 : 0.68;
  const shoulderX = swim ? torsoR * 1.12 : torsoR * 0.9;
  const mkArm = (s: number) => {
    const sh = joint(chest.act, s * shoulderX, shoulderY, swim ? 0.05 : 0.02);
    const hand = new THREE.Group();
    let fore: Joint;
    if (spec.hands === "wings") {
      // a wing: one feathered blade with three tip feathers, attached at the shoulder
      const w = sphere(0.3, shade(base, -0.12), 0.45, 1.1, 0.28);
      w.position.set(s * 0.1, -0.22, -0.02);
      w.rotation.z = s * 0.25;
      sh.act.add(w);
      fore = joint(sh.act, s * 0.12, -0.5, 0);
      for (let i = 0; i < 3; i++) {
        const f = sphere(0.07, shade(base, -0.22), 0.6, 1.6, 0.4);
        f.position.set(s * (0.02 + i * 0.04), -0.04 - i * 0.03, 0);
        f.rotation.z = s * (0.2 + i * 0.25);
        fore.act.add(f);
      }
      hand.position.set(0, -0.05, 0.08);
      fore.act.add(hand);
    } else if (spec.hands === "fins" || spec.hands === "flippers") {
      const f = sphere(0.24, shade(base, spec.hands === "flippers" ? -0.05 : -0.12), 0.45, 1, 0.18);
      f.position.set(s * 0.12, -0.16, 0);
      f.rotation.z = s * 0.7;
      sh.act.add(f);
      fore = joint(sh.act, s * 0.22, -0.3, 0);
      hand.position.set(0, 0, 0.05);
      fore.act.add(hand);
    } else {
      const upper = capsule(0.085, 0.18, skin);
      upper.position.y = -0.14;
      sh.act.add(upper);
      fore = joint(sh.act, 0, -0.3, 0);
      const lower = capsule(0.08, 0.16, skin);
      lower.position.y = -0.12;
      fore.act.add(lower);
      hand.position.y = -0.3;
      fore.act.add(hand);
      if (spec.hands === "fingers") {
        // a palm with four fingers and a thumb
        const palm = sphere(0.085, acc, 1, 1.05, 0.7);
        hand.add(palm);
        for (let i = 0; i < 4; i++) {
          const fg = capsule(0.022, 0.07, acc);
          fg.position.set((i - 1.5) * 0.04, -0.1, 0.01);
          fg.rotation.z = (i - 1.5) * 0.12;
          hand.add(fg);
        }
        const th = capsule(0.022, 0.06, acc);
        th.position.set(-s * 0.08, -0.03, 0.03);
        th.rotation.z = s * 1.0;
        hand.add(th);
      } else {
        // a round paw with three toe beans
        const paw = sphere(0.1, kind === "bee" ? 0x1f1a17 : skin, 1, 0.9, 0.9);
        hand.add(paw);
        if (kind !== "bee")
          for (let i = -1; i <= 1; i++) {
            const bean = sphere(0.026, acc);
            bean.position.set(i * 0.05, -0.06, 0.07);
            hand.add(bean);
          }
      }
      hit.push(upper, lower);
    }
    return { sh, fore, hand };
  };
  const L = mkArm(-1);
  const R = mkArm(1);

  // ----- legs: hip → thigh → shin → foot -----
  const mkLeg = (s: number) => {
    const j = joint(hips.act, s * 0.22, 0.06, 0);
    if (swim || spec.feet === "none") return j;
    if (spec.feet === "bird") {
      const shin = capsule(0.03, legLen, kind === "crow" ? 0x475569 : 0xf59e0b);
      shin.position.y = -legLen / 2 - 0.02;
      j.act.add(shin);
      for (let i = -1; i <= 1; i++) {
        const toe = capsule(0.025, 0.12, kind === "crow" ? 0x475569 : 0xf59e0b);
        toe.rotation.x = Math.PI / 2;
        toe.rotation.y = i * 0.5;
        toe.position.set(i * 0.05, -legLen - 0.08, 0.07);
        j.act.add(toe);
      }
      return j;
    }
    const thigh = capsule(0.13, Math.max(0.04, legLen - 0.18), skin);
    thigh.position.y = -legLen / 2 + 0.04;
    j.act.add(thigh);
    hit.push(thigh);
    const footC = spec.feet === "hooves" ? 0x3b2316 : spec.feet === "webbed" ? shade(base, -0.1) : spec.feet === "paws" && kind !== "bee" ? shade(base, -0.06) : kind === "bee" ? 0x1f1a17 : base;
    const long = spec.feet === "long";
    const foot = sphere(0.14, footC, 1, 0.55, long ? 2.1 : 1.35);
    foot.position.set(0, -legLen - 0.06, long ? 0.16 : 0.08);
    j.act.add(foot);
    if (spec.feet === "hooves") {
      const cuff = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 14)), mat(acc));
      cuff.position.y = -legLen + 0.02;
      j.act.add(cuff);
    }
    if (spec.feet === "paws" && kind !== "bee")
      for (let i = -1; i <= 1; i++) {
        const t = sphere(0.035, acc);
        t.position.set(i * 0.06, -legLen - 0.05, 0.26);
        j.act.add(t);
      }
    return j;
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  // ----- tail -----
  let tail: Joint | null = null;
  if (spec.tail && spec.tail !== "none") {
    tail = joint(hips.act, 0, swim ? 0 : 0.24, swim ? -torsoR * 1.05 : -torsoR * 0.72);
    const t = spec.tail;
    // a segment that starts at the tail's root (inside the body) and points along d
    const along = (m: T3.Object3D, d: [number, number, number], len: number, from = 0) => {
      const v = new THREE.Vector3(...d).normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
      m.position.copy(v.clone().multiplyScalar(from + len / 2));
      return v;
    };
    if (t === "stub") tail.act.add(sphere(0.12, kind === "lamb" ? acc : acc === base ? 0xffffff : acc));
    else if (t === "long" || t === "tuft" || t === "thick") {
      const len = t === "thick" ? 0.7 : t === "long" ? 0.6 : 0.5;
      const r = t === "thick" ? 0.14 : 0.04;
      const seg1 = t === "long" ? capsule(0.07, len, mat(0x2563eb)) : capsule(r, len, skin);
      const d: [number, number, number] = t === "thick" ? [0, -0.42, -1] : t === "long" ? [0, -0.55, -1] : [0, -0.35, -1];
      const v = along(seg1, d, len);
      if (t === "thick") seg1.scale.set(1, 1, 0.85);
      tail.act.add(seg1);
      if (t === "tuft") {
        const tip = sphere(0.09, kind === "zebra" ? 0x111827 : shade(base, -0.35), 1, 1.4, 1);
        tip.position.copy(v.clone().multiplyScalar(len + 0.06));
        tail.act.add(tip);
      }
      if (t === "long") {
        // parrot: long red and yellow tail feathers beside the blue one
        for (const [x, c] of [[-0.08, 0xef4444], [0.08, 0xfacc15]] as const) {
          const f = capsule(0.045, 0.5, c);
          along(f, [x * 2, -0.6, -1], 0.5);
          f.position.x += x;
          tail.act.add(f);
        }
      }
    } else if (t === "bushy") {
      const b = sphere(0.22, skin, 0.8, 0.8, 1.9);
      b.position.set(0.05, 0.1, -0.32);
      b.rotation.x = -0.6;
      const tip = sphere(0.14, 0xffffff, 0.9, 0.9, 1.2);
      tip.position.set(0.05, 0.32, -0.62);
      tail.act.add(b, tip);
    } else if (t === "curl") {
      const c = new THREE.Mesh(geo(new THREE.TorusGeometry(0.2, 0.045, 8, 28, Math.PI * 1.6)), skin);
      c.position.set(0, 0.28, -0.12);
      c.rotation.y = Math.PI / 2;
      const stem = capsule(0.045, 0.28, skin);
      stem.rotation.x = -1;
      stem.position.set(0, 0.04, -0.12);
      tail.act.add(c, stem);
    } else if (t === "fan") {
      for (let i = -2; i <= 2; i++) {
        const f = sphere(0.08, shade(base, -0.18), 0.6, 0.4, 2.2);
        f.position.set(i * 0.06, -0.1, -0.16);
        f.rotation.y = i * 0.22;
        f.rotation.x = 0.35;
        tail.act.add(f);
      }
    } else if (t === "fin" || t === "fluke") {
      for (const s of [-1, 1]) {
        const f = sphere(0.24, shade(base, -0.12), 0.35, 1, 0.12);
        if (t === "fluke") {
          f.scale.set(1, 0.35, 0.2);
          f.position.set(s * 0.18, 0.18, -0.25);
          f.rotation.z = s * 0.3;
        } else {
          f.position.set(0, s * 0.16, -0.22);
          f.rotation.x = s * 0.6;
        }
        tail.act.add(f);
      }
      const st = capsule(0.12, 0.18, skin);
      st.rotation.x = Math.PI / 2;
      st.position.z = -0.08;
      tail.act.add(st);
    } else if (t === "stinger") {
      const st = cone(0.06, 0.18, 0x1f1a17, 8);
      st.rotation.x = -Math.PI / 2;
      st.position.set(0, -0.05, -0.05);
      tail.act.add(st);
    }
  }

  // anchors for outfits and accessories
  const faceA = new THREE.Group();
  faceA.position.set(0, hy + 0.06, fz + 0.12);
  face.add(faceA);
  const neckA = new THREE.Group();
  neckA.position.set(0, swim ? -0.2 : 0.86, swim ? torsoR * 0.95 : 0.4);
  chest.act.add(neckA);

  const height = swim ? 1.3 : hipY + 0.88 + neckLen + headR * 1.75 + (spec.ears === "long" ? 0.45 : 0);
  return {
    root,
    hips,
    chest,
    head,
    armL: L.sh,
    armR: R.sh,
    foreL: L.fore,
    foreR: R.fore,
    handL: L.hand,
    handR: R.hand,
    legL,
    legR,
    tail,
    earL,
    earR,
    eyes,
    pupils,
    browL,
    browR,
    mouths: { smile, open, sad, o: oh },
    anchors: { top, face: faceA, neck: neckA },
    hit,
    height,
    form: spec.form,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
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
