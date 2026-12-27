import { blobDist, C, cells, E, hash, R, spread, type Blob, type Field, type Part, type V3 } from "./sculpt";
import type { FaceSpot } from "./look";
import { shade, type Kind } from "./palette";

export type { Kind } from "./palette";

/**
 * The nineteen friends, one design each. What holds them together: big heads, eyes set low and wide, glossy irises,
 * soft plush skin, the same cheeky blush and the blue Sunday-school scarf with a yellow heart. What sets them apart:
 * outline, proportions, face, texture, eye colour and one personal touch each (see `trait`).
 *
 * Units: about 2 tall. Parts are modelled in the space of their own joint, right side only (the left is mirrored).
 */

export type Form = "mammal" | "bird" | "swim" | "insect" | "reptile";

export type Tint = { base: number; acc?: number; dark?: number; third?: number; gloss?: number; fuzz?: number; grain?: number; grainDir?: V3; soft?: number; pat?: [number, number] };
export type Piece = { key: string; at: V3; part: Part; tint: Tint; mirror?: boolean; tag?: string; rot?: V3; fine?: boolean };
export type Limb = { at: V3; rest: number; upper: Part; fore?: Part; elbow: V3; hand: V3; tint?: Partial<Tint> };
export type Design = {
  form: Form;
  trait: string;
  turn?: number;
  hipY: number;
  neck: V3; // head joint, from the hips
  body: Part;
  head?: Part; // swimmers wear their face on the body
  tint: Tint;
  headTint?: Partial<Tint>;
  eye: { x: number; y: number; r: [number, number]; iris: number; skin: number; big?: number; turn?: number; rim?: number; out?: number };
  face: FaceSpot;
  nose?: { y: number; r: V3; c: number; dz?: number };
  arm: Limb;
  leg?: { at: V3; part: Part; tint?: Partial<Tint> };
  ear?: { at: V3; part: Part; tint?: Partial<Tint>; restL?: number; partL?: Part };
  tail?: { at: V3; part: Part; tint?: Partial<Tint> };
  beak?: { at: V3; upper: Part; lower: Part; c: number; c2?: number };
  onHead?: Piece[];
  onBody?: Piece[];
  scarf?: { y: number; r: number; thick: number; sz: number; z?: number; c?: number; heart?: number } | null;
  badge?: { on: "body" | "head"; at: V3; c?: number };
};

/** darker, richer and a touch warmer than plain "less light" */
export const deepen = (c: number, k: number) => {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return (Math.round(r * (1 - k * 0.75)) << 16) | (Math.round(g * (1 - k)) << 8) | Math.round(b * (1 - k * 0.95));
};
const lum = (c: number) => (((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114) / 255;

const HOOF = 0x4a3028;
const none = 9;
const near = (b: Blob): Field => (x, y, z) => blobDist(b, x, y, z);
const only = (acc: Field) => (x: number, y: number, z: number): V3 => [acc(x, y, z), none, none];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- shared anatomy ----------
const paw = (r = 0.12, s = 1): Part => ({ blobs: [C([0, 0.03, 0], [0.01, -0.11, 0.01], r * 0.92, r, { k: 0.04 }), E([0.01, -0.15, 0.03], [r * 1.16 * s, r * 0.98 * s, r * 1.12 * s], { k: 0.05 }), E([-0.09 * s, -0.12, 0.08], 0.045 * s, { k: 0.03 })] });
const upper = (r = 0.125, len = 0.15): Part => ({ blobs: [C([0, 0.02, 0], [0.01, -len, 0], r * 1.04, r * 0.95)] });
const arm = (at: V3, o: { r?: number; rest?: number; len?: number; s?: number; tint?: Partial<Tint>; fore?: Part } = {}): Limb => {
  const len = o.len ?? 0.15;
  return { at, rest: o.rest ?? 0.42, upper: upper(o.r, len), fore: o.fore ?? paw(o.r ? o.r * 0.96 : 0.12, o.s), elbow: [0.01, -len, 0], hand: [0.02, -0.17, 0.12], tint: o.tint };
};
/** short sturdy leg ending in a soft foot with toe dents */
const leg = (h: number, r = 0.16, foot: V3 = [0.17, 0.11, 0.24], toes = true): Part => ({
  blobs: [
    C([0, 0.02, 0], [0.01, -h + 0.14, 0.01], r, r * 0.94),
    E([0.015, -h + foot[1] * 0.92, 0.075], foot, { k: 0.1 }),
    ...(toes ? [C([0.075, -h + 0.13, 0.33], [0.07, -h + 0.05, 0.33], 0.012, 0.012, { sub: true, k: 0.035 }), C([-0.05, -h + 0.13, 0.33], [-0.045, -h + 0.05, 0.33], 0.012, 0.012, { sub: true, k: 0.035 })] : []),
  ],
  paint: (x, y) => [none, y + h - 0.13, none],
});
const hoof = (h: number, r = 0.125): Part => ({
  blobs: [C([0, 0.02, 0], [0, -h + 0.16, 0.01], r, r * 0.92), C([0, -h + 0.16, 0.01], [0, -h + 0.075, 0.03], r * 0.98, r * 1.12, { k: 0.03 }), C([0, -h + 0.16, 0.2], [0, -h, 0.2], 0.012, 0.016, { sub: true, k: 0.03 })],
  paint: (x, y) => [none, y + h - 0.15, none],
});
const roundEar = (r: number): Part => ({
  blobs: [E([0, r * 0.7, 0], [r, r, r * 0.55]), E([0, r * 0.72, r * 0.62], [r * 0.62, r * 0.62, r * 0.35], { sub: true, k: 0.05 })],
  paint: only(near(E([0, r * 0.7, r * 0.5], [r * 0.66, r * 0.66, r * 0.6]))),
});
/** curls: rounded puffs with creases between them */
const curls = (pts: V3[], size: number, amount: number, where?: Field): Field => {
  const c = cells(pts);
  return (x, y, z) => {
    const [d] = c(x, y, z);
    const t = Math.min(1, d / size);
    return (t * t * 1.5 - 0.75) * amount * (where ? where(x, y, z) : 1);
  };
};
/** a wing: shoulder, blade, and three long feathers; painted in rows */
const wing = (o: { l?: number; w?: number; tips?: number } = {}): Part => {
  const l = o.l ?? 0.44, w = o.w ?? 0.17;
  return {
    blobs: [
      E([0.05, -l * 0.42, 0], [0.085, l * 0.52, w], { k: 0.06, rot: [0, 0, 0.12] }),
      C([0.09, -l * 0.7, 0.07], [0.13, -l * 1.02, 0.05], 0.06, 0.04, { k: 0.03 }),
      C([0.09, -l * 0.7, -0.03], [0.14, -l * 1.12, -0.06], 0.06, 0.04, { k: 0.03 }),
      C([0.08, -l * 0.62, -0.12], [0.12, -l * 0.98, -0.19], 0.055, 0.035, { k: 0.03 }),
    ],
    paint: (x, y, z) => [Math.abs(y + l * 0.62 + Math.cos(z * 42) * 0.02) - 0.035, y + l * 0.78 + Math.cos(z * 42) * 0.02, none],
  };
};
const birdLeg = (h: number): Part => ({
  blobs: [C([0, 0.06, 0], [0, -h + 0.05, 0], 0.045, 0.034, { k: 0.02 }), ...[-0.55, 0, 0.55].map((a) => C([0, -h + 0.045, 0], [Math.sin(a) * 0.16, -h + 0.035, Math.cos(a) * 0.17], 0.034, 0.042, { k: 0.03 })), C([0, -h + 0.045, 0], [0, -h + 0.035, -0.1], 0.032, 0.03, { k: 0.03 })],
});
const beakS = (w: number, l: number, h: number, hook = 0): { upper: Part; lower: Part } => ({
  upper: { blobs: [E([0, 0.02, 0], [w, h, 0.07], { k: 0.06 }), C([0, 0.015, 0.02], [0, -hook * 0.35, l * 0.7], h * 0.82, h * 0.42, { k: 0.06 }), ...(hook ? [C([0, -hook * 0.35, l * 0.7], [0, -hook, l * 0.78], h * 0.42, h * 0.14, { k: 0.05 })] : [C([0, 0, l * 0.65], [0, -0.012, l], h * 0.42, h * 0.16, { k: 0.05 })])] },
  lower: { blobs: [E([0, -h * 0.42, 0], [w * 0.78, h * 0.5, 0.06], { k: 0.05 }), C([0, -h * 0.5, 0.01], [0, -h * 0.55, l * 0.62], h * 0.42, h * 0.18, { k: 0.05 })] },
});

type Mk = (base: number, acc: number) => Design;

export const DESIGNS: Record<Kind, Mk> = {
  // ------------------------------------------------------------------ Lumi: soft cloud of wool, sleepy-gentle eyes
  lamb: (base, acc) => {
    const wool = spread(90, [0, 0.22, 0], [0.47, 0.42, 0.43]);
    const cap = spread(120, [0, 0.56, -0.08], [0.63, 0.47, 0.54]);
    const skin = acc;
    return {
      form: "mammal", trait: "cloud-soft wool with a forelock curl", hipY: 0.44, neck: [0, 0.52, 0.02],
      tint: { base, acc: skin, grain: 0.1, grainDir: [34, 34, 34], fuzz: 0.5 },
      body: { blobs: [E([0, 0.22, 0], [0.44, 0.4, 0.4])], bump: curls(wool, 0.105, 0.055) },
      head: { blobs: [E([0, 0.4, 0.02], [0.47, 0.43, 0.42]), E([0, 0.24, 0.32], [0.24, 0.17, 0.17], { k: 0.16 })] },
      headTint: { base: skin, grain: 0.05, fuzz: 0.35 },
      eye: { x: 0.235, y: 0.38, r: [0.112, 0.135], iris: 0x6b4a86, skin },
      face: { mx: [0, 0.2, 0.1], brow: [0.235, 0.575, 0.05], cheek: [0.36, 0.235, 0.085], cat: 1, ink: 0.27 },
      nose: { y: 0.3, r: [0.062, 0.042, 0.04], c: 0xe2788a },
      arm: arm([0.36, 0.36, 0.06], { r: 0.1, tint: { base: skin, dark: HOOF } }),
      leg: { at: [0.19, -0.02, 0.02], part: hoof(0.42), tint: { base: skin, dark: 0x7a5145 } },
      ear: { at: [0.44, 0.47, 0], part: { blobs: [C([0, 0, 0], [0.24, -0.1, 0.03], 0.07, 0.095, { k: 0.05 }), E([0.17, -0.07, 0.13], [0.13, 0.05, 0.07], { sub: true, k: 0.05, rot: [0, 0, -0.35] })], paint: only(near(E([0.16, -0.07, 0.1], [0.12, 0.05, 0.08]))) }, tint: { base: skin, acc: 0xf59aa8 } },
      tail: { at: [0, 0.16, -0.4], part: { blobs: [E([0, 0, -0.04], 0.14)], bump: curls(spread(26, [0, 0, -0.04], [0.15, 0.15, 0.15]), 0.07, 0.04) } },
      onHead: [
        { key: "wool", at: [0, 0, 0], tint: { base, grain: 0.1, grainDir: [34, 34, 34], fuzz: 0.5 }, part: { blobs: [E([0, 0.55, -0.08], [0.6, 0.45, 0.51]), E([0, 0.3, 0.5], [0.5, 0.34, 0.5], { sub: true, k: 0.12 })], bump: curls(cap, 0.125, 0.065) } },
        { key: "curl", at: [0, 0.8, 0.36], tint: { base, grain: 0.1, fuzz: 0.5 }, part: { blobs: [E([0, 0, 0], [0.13, 0.1, 0.1]), E([0.1, -0.04, 0.01], 0.085, { k: 0.02 }), E([-0.1, -0.03, 0.01], 0.09, { k: 0.02 }), E([0.01, -0.1, 0.05], 0.06, { k: 0.02 })] } },
      ],
      scarf: { y: 0.49, r: 0.33, thick: 0.075, sz: 0.95 },
    };
  },
  // ------------------------------------------------------------------ Leo: a sunburst mane, broad and proud
  lion: (base, acc) => {
    const mane = deepen(base, 0.42);
    const lobes = (n: number, amp: number, cy: number): Field => (x, y, z) => {
      const a = Math.atan2(y - cy, x);
      const r = Math.hypot(x, y - cy);
      return -(0.5 + 0.5 * Math.cos(a * n + Math.sin(a * 3) * 0.35)) * amp * smooth(0.3, 0.75, r) + Math.sin(z * 26 + a * 4) * 0.004;
    };
    return {
      form: "mammal", trait: "a sunburst mane and a big, brave grin", hipY: 0.46, neck: [0, 0.54, 0],
      tint: { base, acc, dark: base, grain: 0.13 },
      body: { blobs: [E([0, 0.32, 0], [0.37, 0.34, 0.31]), E([0, 0.1, 0.01], [0.36, 0.28, 0.32], { k: 0.2 })], paint: only(near(E([0, 0.18, 0.36], [0.25, 0.29, 0.25]))) },
      head: {
        blobs: [E([0, 0.42, 0], [0.55, 0.47, 0.46]), E([0.12, 0.25, 0.42], [0.155, 0.12, 0.13], { m: true, k: 0.09 }), E([0, 0.14, 0.36], [0.13, 0.09, 0.1], { k: 0.09 }), C([0, 0.52, 0.42], [0, 0.35, 0.5], 0.09, 0.09, { k: 0.12 })],
        paint: only((x, y, z) => Math.min(blobDist(E([0.12, 0.23, 0.44], [0.185, 0.145, 0.2], { m: true }), x, y, z), blobDist(E([0, 0.13, 0.4], [0.16, 0.11, 0.2]), x, y, z))),
      },
      eye: { x: 0.24, y: 0.44, r: [0.115, 0.14], iris: 0xb4640f, skin: base },
      face: { mx: [0, 0.205, 0.125], brow: [0.25, 0.66, 0.075], cheek: [0.4, 0.29, 0.085], cat: 1, ink: 0.3 },
      nose: { y: 0.335, r: [0.095, 0.062, 0.05], c: 0x6b2a22 },
      arm: arm([0.33, 0.42, 0.04], { r: 0.125, s: 1.08 }),
      leg: { at: [0.2, -0.02, 0.02], part: leg(0.44, 0.155) },
      ear: { at: [0.4, 0.76, 0.05], part: roundEar(0.155), tint: { base, acc: 0xffd9a8 } },
      tail: { at: [0, 0.06, -0.28], part: { blobs: [C([0, 0, 0], [0.24, 0.12, -0.2], 0.05, 0.042), C([0.24, 0.12, -0.2], [0.42, 0.42, -0.14], 0.042, 0.04), E([0.45, 0.52, -0.12], [0.11, 0.16, 0.11], { k: 0.05 }), C([0.45, 0.6, -0.12], [0.41, 0.72, -0.12], 0.06, 0.02, { k: 0.05 })], paint: (x, y) => [none, 0.42 + Math.cos(x * 60) * 0.012 - y, none] }, tint: { base, dark: mane } },
      onHead: [
        { key: "mane", at: [0, 0, 0], tint: { base: mane, acc: deepen(base, 0.2), grain: 0.2, grainDir: [30, 30, 14], fuzz: 0.4 }, part: { blobs: [E([0, 0.42, -0.14], [0.69, 0.65, 0.33])], bump: lobes(13, 0.13, 0.42), paint: only((x, y, z) => Math.hypot(x, (y - 0.42) * 1.06) - 0.63 - 0.02 * Math.cos(Math.atan2(y - 0.42, x) * 13) + (z < -0.1 ? 1 : 0)) } },
        { key: "quiff", at: [0, 0.86, 0.2], tint: { base: mane, grain: 0.2, fuzz: 0.4 }, part: { blobs: [C([0, -0.02, 0], [0.09, 0.1, 0.12], 0.1, 0.035), C([-0.08, -0.03, 0], [-0.05, 0.1, 0.12], 0.085, 0.03, { k: 0.03 }), C([0.09, -0.04, 0], [0.2, 0.05, 0.1], 0.08, 0.03, { k: 0.03 })] } },
      ],
      scarf: { y: 0.55, r: 0.29, thick: 0.075, sz: 0.95 },
    };
  },
  // ------------------------------------------------------------------ Ollie: round spectacles, speckled waistcoat
  owl: (base, acc) => {
    const dark = deepen(base, 0.34);
    const b = beakS(0.07, 0.15, 0.075, 0.09);
    return {
      form: "bird", trait: "round reading glasses and a speckled waistcoat", hipY: 0.3, neck: [0, 0.6, 0],
      tint: { base, acc, dark, grain: 0.14, grainDir: [40, 16, 40], pat: [3, 0.13] },
      body: {
        blobs: [E([0, 0.3, 0], [0.47, 0.46, 0.42]), E([0, 0.12, 0], [0.42, 0.3, 0.38], { k: 0.2 })],
        paint: (x, y, z) => {
          const tum = blobDist(E([0, 0.2, 0.42], [0.31, 0.38, 0.3]), x, y, z);
          return [tum, none, none];
        },
      },
      head: {
        blobs: [E([0, 0.36, 0], [0.57, 0.46, 0.46]), C([0.3, 0.62, 0.02], [0.47, 0.9, -0.03], 0.15, 0.03, { m: true, k: 0.14 })],
        paint: (x, y, z) => {
          const disc = blobDist(E([0.2, 0.34, 0.42], [0.245, 0.27, 0.3], { m: true }), x, y, z);
          const vee = Math.abs(x) * 0.95 + 0.4 - y;
          return [Math.max(disc, -z), Math.max(y > 0.55 ? vee + 0.12 : none, -z, 0.02 - disc), none];
        },
      },
      eye: { x: 0.205, y: 0.36, r: [0.145, 0.155], iris: 0xe08a12, skin: acc, big: 0.72 },
      face: { mx: [0, 0, 0], brow: [0.21, 0.61, 0.075], cheek: [0.36, 0.15, 0.07], cat: 0, ink: 0 },
      beak: { at: [0, 0.25, 0.46], ...b, c: 0xf6a623, c2: 0xd9820f },
      arm: { at: [0.42, 0.46, -0.02], rest: 0.12, upper: wing({ l: 0.5, w: 0.2 }), elbow: [0.1, -0.44, 0], hand: [0.03, 0, 0.12], tint: { base: dark, acc: shade(base, 0.25), dark: deepen(base, 0.55) } },
      leg: { at: [0.17, -0.06, 0.06], part: birdLeg(0.24), tint: { base: 0xf6a623, gloss: 0.3, grain: 0 } },
      tail: { at: [0, 0.06, -0.34], part: { blobs: [-0.1, 0, 0.1].map((x) => C([x * 0.5, 0, 0], [x * 1.6, -0.17, -0.2], 0.08, 0.06, { k: 0.03 })) }, tint: { base: dark } },
      onHead: [
        { key: "specs", at: [0, 0.36, 0.52], tag: "specs", fine: true, tint: { base: 0x23304f, gloss: 0.8, grain: 0, fuzz: 0.1 }, part: { blobs: [], } },
      ],
      scarf: { y: 0.64, r: 0.4, thick: 0.07, sz: 0.92 },
    };
  },
  // ------------------------------------------------------------------ Bo: the big hug, wide and heavy-bottomed
  bear: (base, acc) => ({
    form: "mammal", trait: "a big round tummy made for hugs", hipY: 0.42, neck: [0, 0.6, 0],
    tint: { base, acc, grain: 0.18 },
    body: { blobs: [E([0, 0.36, 0], [0.42, 0.36, 0.35]), E([0, 0.12, 0.03], [0.5, 0.36, 0.43], { k: 0.2 })], paint: only(near(E([0, 0.12, 0.5], [0.35, 0.33, 0.32]))) },
    head: { blobs: [E([0, 0.38, 0], [0.6, 0.47, 0.47]), E([0.3, 0.26, 0.14], [0.28, 0.24, 0.26], { m: true, k: 0.2 }), E([0, 0.24, 0.41], [0.225, 0.165, 0.17], { k: 0.09 })], paint: only(near(E([0, 0.23, 0.48], [0.26, 0.195, 0.2]))) },
    eye: { x: 0.25, y: 0.42, r: [0.1, 0.125], iris: 0x5b3416, skin: base, big: 0.84 },
    face: { mx: [0, 0.2, 0.115], brow: [0.26, 0.62, 0.075], cheek: [0.42, 0.25, 0.09], cat: 1, ink: 0.27 },
    nose: { y: 0.315, r: [0.1, 0.07, 0.055], c: 0x33201d },
    arm: arm([0.4, 0.44, 0.04], { r: 0.15, rest: 0.5, s: 1.05 }),
    leg: { at: [0.25, -0.02, 0.03], part: leg(0.4, 0.18, [0.19, 0.12, 0.25]) },
    ear: { at: [0.42, 0.7, -0.02], part: roundEar(0.185), tint: { base, acc } },
    tail: { at: [0, 0.12, -0.42], part: { blobs: [E([0, 0, 0], 0.12)] } },
    scarf: { y: 0.6, r: 0.36, thick: 0.08, sz: 0.92 },
  }),
  // ------------------------------------------------------------------ Dot: sleek, bright white, carries an olive sprig
  dove: (base, acc) => ({
    ...feathered(base, acc, { trait: "an olive sprig, always ready to share", hipY: 0.3, plump: 0.94, headR: [0.44, 0.42, 0.41], iris: 0x2f6fb5, beak: beakS(0.085, 0.17, 0.062, 0.075), beakC: 0xf58f5c, legC: 0xf0806a, wingT: { base: shade(base, 0.35), acc: deepen(acc, 0.03), dark: deepen(acc, 0.16) }, breast: false, eyeR: [0.105, 0.13] }),
    tail: { at: [0, 0.1, -0.3], part: { blobs: [-2, -1, 0, 1, 2].map((i) => C([i * 0.02, 0, 0], [i * 0.115, 0.2 - Math.abs(i) * 0.035, -0.3], 0.06, 0.062, { k: 0.02 })), paint: (x, y, z) => [none, z + 0.27, none] }, tint: { base: shade(base, 0.3), dark: deepen(acc, 0.1) } },
    onHead: [
      { key: "sprig", at: [0.03, 0.22, 0.56], tint: { base: 0x5a9e4b, acc: 0x8bc66b, grain: 0.05, gloss: 0.25 }, fine: true, part: { blobs: [C([-0.08, 0.01, 0], [0.24, -0.05, 0.02], 0.013, 0.011, { k: 0.01 }), ...[[0.05, 0.055, 0.5], [0.13, -0.085, -0.6], [0.17, 0.035, 0.45], [0.27, -0.055, 0]].map(([x, y, a]) => E([x, y, 0.02], [0.065, 0.028, 0.018], { k: 0.012, rot: [0, 0, a] }))], paint: only((x, y) => Math.sin(x * 60) * 0.03 + y * 0.4) } },
      { key: "plume", at: [0, 0.76, 0.02], tint: { base: shade(base, 0.3), fuzz: 0.5 }, part: { blobs: [C([0, -0.03, 0], [0.02, 0.09, -0.11], 0.06, 0.025), C([0, -0.03, 0], [-0.03, 0.04, -0.15], 0.055, 0.022, { k: 0.03 })] } },
    ],
  }),
  // ------------------------------------------------------------------ Finn: sharp ears, sly smile, enormous tail
  fox: (base, acc) => {
    const sock = 0x4a2b26;
    return {
      form: "mammal", trait: "a huge brush of a tail and a clever smile", hipY: 0.46, neck: [0, 0.52, 0.02],
      tint: { base, acc, dark: sock, grain: 0.18 },
      body: { blobs: [E([0, 0.32, 0], [0.3, 0.32, 0.26]), E([0, 0.08, 0], [0.33, 0.25, 0.29], { k: 0.18 }), C([0, 0.42, 0.2], [0, 0.22, 0.3], 0.13, 0.05, { k: 0.1 })], paint: only((x, y, z) => blobDist(E([0, 0.32, 0.34], [0.2, 0.32, 0.22]), x, y, z) + Math.cos(x * 48) * 0.012) },
      head: {
        blobs: [E([0, 0.42, -0.02], [0.5, 0.42, 0.42]), C([0.3, 0.3, 0.08], [0.6, 0.23, -0.02], 0.2, 0.035, { m: true, k: 0.2 }), C([0, 0.28, 0.32], [0, 0.235, 0.55], 0.18, 0.1, { k: 0.14 })],
        paint: only((x, y, z) => {
          // white cheeks sweeping under the eyes, and the lower half of the snout
          const line = 0.3 - Math.abs(x) * 0.1 + 0.1 * smooth(0.26, 0.6, Math.abs(x));
          return Math.max(y - line + 0.02 * Math.cos(x * 40) * smooth(0.35, 0.5, Math.abs(x)), -z - 0.12);
        }),
      },
      eye: { x: 0.215, y: 0.42, r: [0.105, 0.125], iris: 0x3f8f4a, skin: base },
      face: { mx: [0, 0.195, 0.078], brow: [0.22, 0.61, 0.06], cheek: [0.36, 0.23, 0.07], cat: 1, ink: 0.25 },
      nose: { y: 0.29, r: [0.058, 0.046, 0.045], c: 0x2a1a1a },
      arm: arm([0.27, 0.4, 0.04], { r: 0.105, rest: 0.45, fore: { ...paw(0.102, 1.02), paint: (x, y) => [none, y + 0.075, none] } }),
      leg: { at: [0.165, -0.02, 0.02], part: { ...leg(0.44, 0.13, [0.14, 0.1, 0.21]), paint: (x, y) => [none, y + 0.24, none] } },
      ear: { at: [0.32, 0.72, -0.02], part: { blobs: [C([0, -0.02, 0], [0.13, 0.34, -0.02], 0.17, 0.022, { k: 0.05 }), C([0.01, 0.03, 0.17], [0.11, 0.25, 0.1], 0.1, 0.02, { sub: true, k: 0.05 })], paint: (x, y, z) => [blobDist(C([0.01, 0, 0.12], [0.1, 0.22, 0.06], 0.1, 0.02), x, y, z), 0.21 - y, none] }, tint: { base, acc, dark: sock } },
      tail: { at: [0.02, 0.05, -0.24], part: { blobs: [C([0, 0, 0], [0.24, 0.06, -0.2], 0.075, 0.15, { k: 0.1 }), C([0.24, 0.06, -0.2], [0.5, 0.36, -0.2], 0.16, 0.2, { k: 0.12 }), C([0.5, 0.36, -0.2], [0.53, 0.76, -0.14], 0.2, 0.03, { k: 0.14 })], paint: only((x, y) => 0.5 + Math.cos(x * 44) * 0.035 - y) } },
      scarf: { y: 0.5, r: 0.25, thick: 0.068, sz: 0.95 },
    };
  },
  // ------------------------------------------------------------------ Kiki: round as a ball, head back, singing
  bird: (base, acc) => ({
    ...feathered(base, acc, { trait: "round as a ball and always mid-song", hipY: 0.26, plump: 1.1, headR: [0.5, 0.44, 0.44], iris: 0x7a3d12, beak: beakS(0.105, 0.17, 0.08, 0.085), beakC: 0xffa62b, legC: 0xf0862b, wingT: { base: deepen(base, 0.14), acc: shade(base, 0.45), dark: deepen(base, 0.36) }, breast: true, eyeR: [0.115, 0.14] }),
    tail: { at: [0, 0.14, -0.38], part: { blobs: [-1, 0, 1].map((i) => C([i * 0.02, 0, 0], [i * 0.09, 0.22, -0.26], 0.06, 0.055, { k: 0.02 })) }, tint: { base: deepen(base, 0.22) } },
    onHead: [{ key: "swoop", at: [0, 0.76, 0.02], tint: { base: deepen(base, 0.12), grain: 0.12, fuzz: 0.4 }, part: { blobs: [C([0, -0.04, 0.04], [0.02, 0.16, 0.0], 0.085, 0.05), C([0.02, 0.16, 0.0], [0.06, 0.24, 0.12], 0.05, 0.022, { k: 0.05 }), C([-0.02, -0.03, -0.05], [-0.08, 0.14, -0.1], 0.07, 0.025, { k: 0.04 }), C([0.03, -0.03, -0.04], [0.13, 0.11, -0.06], 0.065, 0.025, { k: 0.04 })] } }],
  }),
  // ------------------------------------------------------------------ Wendy: huge calm smile, pleated tummy
  whale: (base, acc) => ({
    form: "swim", trait: "a heart-shaped spout and the calmest smile in the sea", hipY: 0.66, neck: [0, 0, 0],
    tint: { base, acc, dark: deepen(base, 0.3), third: shade(base, 0.35), gloss: 0.14, fuzz: 0.4, grain: 0.05, grainDir: [18, 18, 18], pat: [2, 0.115] },
    body: {
      blobs: [E([0, 0.04, 0.04], [0.76, 0.58, 0.62]), E([0, -0.14, 0.12], [0.72, 0.42, 0.56], { k: 0.2 }), C([0, 0.0, -0.4], [0, 0.22, -0.86], 0.36, 0.13, { k: 0.3 })],
      paint: (x, y, z) => {
        const tum = y + 0.13 - 0.12 * smooth(0.25, 0.75, Math.abs(x)) - (z < 0 ? -z * 0.3 : 0);
        const freck = Math.min(...([[0.42, 0.42, 0.4], [0.52, 0.34, 0.35], [0.36, 0.5, 0.32]] as V3[]).map((p, i) => Math.hypot(Math.abs(x) - p[0], y - p[1]) - 0.03 + i * 0.005));
        return [tum, none, z > 0 ? freck : none];
      },
    },
    eye: { x: 0.4, y: 0.09, r: [0.095, 0.12], iris: 0x1b3f8f, skin: base, big: 0.86, turn: 0.45 },
    face: { mx: [0, -0.07, 0.21], brow: [0.4, 0.29, 0.06], cheek: [0.54, -0.03, 0.08], cat: 0, ink: 0 },
    arm: { at: [0.66, -0.16, 0.12], rest: 0.75, upper: { blobs: [E([0.05, -0.2, -0.03], [0.075, 0.27, 0.16], { k: 0.05, rot: [0.25, 0, 0.1] })], paint: only((x) => x + 0.0) }, elbow: [0.06, -0.3, 0], hand: [0, 0, 0.08], tint: { base, acc: shade(base, 0.2) } },
    tail: { at: [0, 0.24, -0.88], part: { blobs: [C([0, -0.06, 0.06], [0, 0.1, -0.02], 0.12, 0.09), E([0.24, 0.27, -0.06], [0.27, 0.12, 0.075], { m: true, k: 0.12, rot: [0, 0, 0.5] })], paint: (x, y) => [none, none, 0.36 - y] }, tint: { base: deepen(base, 0.08), third: shade(base, 0.3) } },
    onBody: [
      { key: "spout", at: [0, 0.6, -0.02], tag: "spout", tint: { base: 0xaee3ff, acc: 0xffffff, gloss: 0.8, fuzz: 0.7, grain: 0 }, part: { blobs: [C([0, 0, 0], [0, 0.15, 0], 0.03, 0.045), C([0, 0.15, 0], [0.16, 0.31, 0], 0.045, 0.085, { m: true, k: 0.05 }), C([0, 0.15, 0], [0, 0.24, 0], 0.05, 0.05, { k: 0.05 })] } },
    ],
    badge: { on: "body", at: [0.36, -0.32, 0.6] },
    scarf: null,
  }),
  // ------------------------------------------------------------------ Gil: clownfish bands, flouncy fins
  fish: (base, acc) => ({
    form: "swim", trait: "bold bands and ribbon fins that never stop fluttering", turn: 0.38, hipY: 0.66, neck: [0, 0, 0],
    tint: { base, acc: 0xffffff, dark: 0x54301f, third: acc, gloss: 0.2, fuzz: 0.3, grain: 0.06, grainDir: [24, 24, 24] },
    body: {
      blobs: [E([0, 0, 0.06], [0.56, 0.58, 0.54]), C([0, 0, -0.2], [0, 0.02, -0.62], 0.42, 0.13, { k: 0.25 })],
      paint: (x, y, z) => {
        const band = (c: number, w: number, bow: number) => Math.abs(z - c + bow * (y * y + x * x * 0.3)) - w;
        const a = band(0.3 - Math.abs(x) * 0.1, 0.085, 0.55), b = band(-0.3, 0.07, -0.1);
        const w = Math.min(a, b);
        return [w, Math.abs(w) - 0.022, Math.max(blobDist(E([0, -0.34, 0.5], [0.3, 0.24, 0.3]), x, y, z), -w + 0.02)];
      },
    },
    eye: { x: 0.245, y: 0.12, r: [0.125, 0.145], iris: 0x1f7a8c, skin: base, turn: 0.25 },
    face: { mx: [0, -0.13, 0.115], brow: [0.245, 0.335, 0.06], cheek: [0.33, -0.07, 0.075], cat: 0, ink: 0 },
    arm: { at: [0.5, -0.12, 0.06], rest: 0.95, upper: finPart(0.32, 0.2), elbow: [0.05, -0.28, 0], hand: [0, 0, 0.08], tint: { base, dark: 0x54301f, acc: shade(base, 0.25) } },
    tail: { at: [0, 0.02, -0.66], part: { blobs: [C([0, 0, 0.05], [0, 0, -0.08], 0.1, 0.07), E([0, 0.2, -0.24], [0.045, 0.25, 0.17], { k: 0.08, rot: [-0.55, 0, 0] }), E([0, -0.2, -0.24], [0.045, 0.25, 0.17], { k: 0.08, rot: [0.55, 0, 0] })], paint: (x, y, z) => [Math.abs(Math.sin(Math.atan2(y, -z) * 11)) - 0.25 + (z > -0.12 ? 1 : 0), 0.36 - Math.hypot(y, z * 0.95), none] }, tint: { base, acc: shade(base, 0.22), dark: 0x54301f } },
    onBody: [
      { key: "dorsal", at: [0, 0.5, -0.06], tag: "flutter", tint: { base, acc: shade(base, 0.22), dark: 0x54301f, gloss: 0.4 }, part: { blobs: [E([0, 0.02, 0.1], [0.05, 0.19, 0.17], { k: 0.06, rot: [-0.35, 0, 0] }), E([0, 0.05, -0.08], [0.045, 0.25, 0.15], { k: 0.06, rot: [-0.7, 0, 0] }), E([0, 0, -0.26], [0.04, 0.16, 0.13], { k: 0.06, rot: [-0.8, 0, 0] })], paint: (x, y, z) => [Math.abs(Math.sin(z * 34)) - 0.22, 0.17 - Math.max(0, -z - 0.1) * 0.25 - y, none] } },
    ],
    badge: { on: "body", at: [0.2, -0.36, 0.5] },
    scarf: null,
  }),
  // ------------------------------------------------------------------ Bea: fuzzy collar, honey stripes, tiny feet
  bee: (base, acc) => {
    const dk = 0x46302b;
    return {
      form: "insect", trait: "a fluffy collar and wings that hum", hipY: 0.38, neck: [0, 0.5, 0.02],
      tint: { base, acc, dark: dk, grain: 0.16, grainDir: [46, 46, 46], fuzz: 0.5 },
      body: { blobs: [E([0, 0.22, -0.02], [0.41, 0.38, 0.38]), C([0, 0.06, -0.14], [0, -0.04, -0.4], 0.28, 0.1, { k: 0.25 })], paint: (x, y, z) => { const v = y - z * 0.28; return [none, Math.min(Math.abs(v - 0.1) - 0.062, Math.abs(v - 0.34) - 0.055, z < -0.2 ? v + 0.03 : none), none]; } },
      head: { blobs: [E([0, 0.4, 0], [0.53, 0.46, 0.46]), E([0.26, 0.26, 0.16], [0.24, 0.2, 0.24], { m: true, k: 0.18 })], paint: (x, y, z) => [none, Math.max(0.62 - y + Math.abs(x) * 0.28 - (z < 0 ? -z * 0.55 : 0) + 0.02 * Math.cos(x * 40), -1), none] },
      headTint: { dark: dk },
      eye: { x: 0.235, y: 0.36, r: [0.13, 0.16], iris: 0x7a4a16, skin: base, big: 0.84 },
      face: { mx: [0, 0.16, 0.105], brow: [0.235, 0.565, 0.055], cheek: [0.39, 0.2, 0.09], cat: 0, ink: 0 },
      arm: arm([0.33, 0.34, 0.1], { r: 0.075, len: 0.13, rest: 0.55, tint: { base: dk } }),
      leg: { at: [0.17, -0.06, 0.08], part: { blobs: [C([0, 0.03, 0], [0.01, -0.2, 0.01], 0.07, 0.065), E([0.01, -0.25, 0.05], [0.1, 0.075, 0.14], { k: 0.05 })] }, tint: { base: dk } },
      onHead: [
        { key: "ant", at: [0.17, 0.8, 0.08], mirror: true, tag: "ant", tint: { base: dk, dark: base, grain: 0.05 }, part: { blobs: [C([0, -0.04, 0], [0.05, 0.16, 0.02], 0.024, 0.02, { k: 0.02 }), C([0.05, 0.16, 0.02], [0.13, 0.24, 0.07], 0.02, 0.02, { k: 0.03 }), E([0.15, 0.27, 0.09], 0.062, { k: 0.02 })] } },
      ],
      onBody: [
        { key: "ruff", at: [0, 0.5, 0], tint: { base: acc, grain: 0.2, grainDir: [40, 40, 40], fuzz: 0.7 }, part: { blobs: [R([0, 0, 0], 0.25, 0.125, 0.95)], bump: curls(Array.from({ length: 34 }, (_, i) => [Math.cos(i * 0.37) * 0.33, (hash(i) - 0.5) * 0.18, Math.sin(i * 0.37) * 0.32] as V3), 0.08, 0.05) } },
        { key: "wingA", at: [0.12, 0.42, -0.3], mirror: true, tag: "buzz", fine: true, tint: { base: 0xe6f6ff, acc: 0xb6def5, gloss: 0.85, fuzz: 0.6, grain: 0 }, part: { blobs: [E([0.34, 0.2, 0], [0.36, 0.19, 0.03], { rot: [0, 0, 0.45] })], paint: only((x, y) => Math.min(Math.abs(y - x * 0.52) - 0.012, Math.abs(y - x * 0.16 - 0.06) - 0.009)) } },
        { key: "wingB", at: [0.12, 0.3, -0.3], mirror: true, tag: "buzz", fine: true, tint: { base: 0xd6efff, acc: 0xb6def5, gloss: 0.85, fuzz: 0.6, grain: 0 }, part: { blobs: [E([0.24, -0.02, 0], [0.24, 0.13, 0.028], { rot: [0, 0, -0.18] })], paint: only((x, y) => Math.abs(y + x * 0.18) - 0.01) } },
      ],
      scarf: null,
      badge: { on: "body", at: [0.2, 0.22, 0.32] },
    };
  },
  // ------------------------------------------------------------------ Tobi: patchwork shell, patient half-smile
  turtle: (base, acc) => {
    const shell = 0x9a6236;
    const plates = [[0, 0.32, -0.5], [0, 0.66, -0.3], [0, -0.02, -0.42], [0.3, 0.5, -0.38], [-0.3, 0.5, -0.38], [0.32, 0.12, -0.42], [-0.32, 0.12, -0.42], [0.5, 0.32, -0.16], [-0.5, 0.32, -0.16], [0.42, 0.66, -0.12], [-0.42, 0.66, -0.12], [0.44, 0.0, -0.14], [-0.44, 0.0, -0.14]] as V3[];
    const cl = cells(plates);
    return {
      form: "reptile", trait: "a patchwork shell he polishes every Saturday", hipY: 0.36, neck: [0, 0.6, 0.06],
      tint: { base, acc, dark: deepen(base, 0.2), gloss: 0.22, grain: 0.09, grainDir: [30, 30, 30], fuzz: 0.3, pat: [4, 0.17] },
      body: { blobs: [E([0, 0.26, 0.05], [0.4, 0.4, 0.3]), C([0, 0.5, 0.05], [0, 0.72, 0.06], 0.16, 0.15, { k: 0.12 })], paint: (x, y, z) => { const p = blobDist(E([0, 0.24, 0.36], [0.31, 0.34, 0.24]), x, y, z); return [p, none, none]; } },
      head: { blobs: [E([0, 0.4, 0], [0.5, 0.44, 0.45]), E([0, 0.24, 0.2], [0.42, 0.22, 0.3], { k: 0.2 })], paint: (x, y, z) => [none, Math.min(...[[0.12, 0.79], [-0.1, 0.76], [0.02, 0.7], [0.24, 0.72], [-0.25, 0.7]].map(([a, b], i) => Math.hypot(x - a, (y - b) * 1.2) - 0.045 + i * 0.004)) + (z < -0.1 ? 1 : 0), none] },
      eye: { x: 0.25, y: 0.4, r: [0.11, 0.13], iris: 0x8a5a16, skin: base, turn: 0.2 },
      face: { mx: [0, 0.18, 0.17], brow: [0.25, 0.6, 0.065], cheek: [0.38, 0.24, 0.08], cat: 0, ink: 0 },
      nose: { y: 0.29, r: [0.045, 0.022, 0.02], c: deepen(base, 0.35), dz: -0.01 },
      arm: { at: [0.34, 0.36, 0.08], rest: 0.75, upper: { blobs: [C([0, 0.02, 0], [0.02, -0.14, 0], 0.095, 0.11)], paint: spots(0.085, 0.03) }, fore: { blobs: [C([0, 0.02, 0], [0.01, -0.1, 0], 0.11, 0.12), E([0.01, -0.16, 0.02], [0.125, 0.12, 0.09], { k: 0.06 })], paint: spots(0.085, 0.032) }, elbow: [0.02, -0.14, 0], hand: [0.02, -0.17, 0.11] },
      leg: { at: [0.23, -0.04, 0.04], part: { ...leg(0.32, 0.14, [0.165, 0.1, 0.21]), paint: spots(0.09, 0.032) } },
      tail: { at: [0, -0.04, -0.34], part: { blobs: [C([0, 0, 0], [0, -0.04, -0.2], 0.08, 0.02)] } },
      onBody: [
        { key: "shell", at: [0, 0, 0], tint: { base: shell, acc: 0xc98a4e, dark: deepen(shell, 0.35), gloss: 0.5, grain: 0.12, grainDir: [14, 14, 14], fuzz: 0.2 }, part: { blobs: [E([0, 0.32, -0.2], [0.55, 0.55, 0.38])], bump: (x, y, z) => { const [a, b] = cl(x, y, z); return z > 0.02 ? 0 : 0.045 * (1 - smooth(0.0, 0.09, b - a)) - 0.015; }, paint: (x, y, z) => { const [a, b] = cl(x, y, z); return z > 0.02 ? [none, none, none] : [a - 0.13, b - a - 0.018, none]; } } },
        { key: "rim", at: [0, 0.32, -0.02], rot: [Math.PI / 2, 0, 0], tint: { base: 0xe0b06c, gloss: 0.45, grain: 0.08, fuzz: 0.2 }, part: { blobs: [R([0, 0, 0], 0.5, 0.062, 1.02)] } },
      ],
      scarf: { y: 0.67, r: 0.2, thick: 0.068, sz: 1, z: 0.06 },
    };
  },
  // ------------------------------------------------------------------ Benny: one ear up, one ear flopped, bouncy feet
  bunny: (base, acc) => {
    const inner = acc;
    const earUp: Part = { blobs: [C([0, 0, 0], [0.05, 0.3, 0], 0.085, 0.115, { k: 0.05 }), C([0.05, 0.3, 0], [0.07, 0.56, -0.01], 0.115, 0.055, { k: 0.08 }), C([0.02, 0.08, 0.13], [0.06, 0.46, 0.11], 0.05, 0.04, { sub: true, k: 0.05 })], paint: only(near(C([0.02, 0.1, 0.09], [0.06, 0.47, 0.07], 0.058, 0.036))) };
    const earFlop: Part = { blobs: [C([0, 0, 0], [0.06, 0.28, 0], 0.085, 0.11, { k: 0.05 }), C([0.06, 0.28, 0], [0.22, 0.36, 0.08], 0.108, 0.105, { k: 0.06 }), C([0.22, 0.36, 0.08], [0.33, 0.14, 0.15], 0.105, 0.065, { k: 0.06 }), C([0.02, 0.08, 0.13], [0.05, 0.24, 0.13], 0.045, 0.04, { sub: true, k: 0.05 })], paint: only(near(C([0.02, 0.08, 0.09], [0.05, 0.22, 0.09], 0.055, 0.045))) };
    return {
      form: "mammal", trait: "one ear up, one ear down, both listening", hipY: 0.42, neck: [0, 0.5, 0.02],
      tint: { base, acc: shade(base, 0.65), grain: 0.13, fuzz: 0.55 },
      body: { blobs: [E([0, 0.28, 0], [0.31, 0.32, 0.28]), E([0, 0.06, 0], [0.37, 0.27, 0.33], { k: 0.18 })], paint: only(near(E([0, 0.18, 0.34], [0.23, 0.28, 0.24]))) },
      head: { blobs: [E([0, 0.4, 0], [0.49, 0.45, 0.44]), E([0.25, 0.25, 0.17], [0.25, 0.21, 0.24], { m: true, k: 0.18 }), E([0.075, 0.225, 0.41], [0.105, 0.085, 0.085], { m: true, k: 0.05 })], paint: only(near(E([0.075, 0.2, 0.42], [0.13, 0.115, 0.14], { m: true }))) },
      eye: { x: 0.235, y: 0.4, r: [0.112, 0.145], iris: 0xc2577a, skin: base, turn: 0.15 },
      face: { mx: [0, 0.185, 0.085], brow: [0.235, 0.61, 0.05], cheek: [0.37, 0.24, 0.09], cat: 1, ink: 0.24 },
      nose: { y: 0.28, r: [0.052, 0.036, 0.035], c: 0xe4718a },
      arm: arm([0.27, 0.36, 0.06], { r: 0.095, rest: 0.42 }),
      leg: { at: [0.19, -0.02, 0.0], part: { ...leg(0.4, 0.15, [0.135, 0.095, 0.33]), paint: () => [none, none, none] } },
      ear: { at: [0.19, 0.76, -0.04], part: earUp, partL: earFlop, tint: { base, acc: inner } },
      tail: { at: [0, 0.08, -0.32], part: { blobs: [E([0, 0, -0.04], 0.13)], bump: curls(spread(28, [0, 0, -0.04], [0.14, 0.14, 0.14]), 0.07, 0.035) }, tint: { base: shade(base, 0.75) } },
      onHead: [{ key: "teeth", at: [0, 0.105, 0.462], tag: "teeth", fine: true, tint: { base: 0xffffff, dark: 0xc9bfc6, gloss: 0.5, grain: 0, fuzz: 0.1 }, part: { blobs: [E([0.022, 0, 0], [0.024, 0.034, 0.018], { m: true, k: 0.006 })], paint: (x) => [none, Math.abs(x) - 0.0035, none] } }],
      scarf: { y: 0.49, r: 0.25, thick: 0.066, sz: 0.95 },
    };
  },
  // ------------------------------------------------------------------ Gigi: all neck and lashes, looks over everything
  giraffe: (base, acc) => {
    const dark = deepen(base, 0.5);
    const pts = spread(46, [0, 0.35, 0], [0.4, 0.85, 0.36], 0.5);
    const cl = cells(pts);
    const patch: Field = (x, y, z) => { const [a, b] = cl(x, y, z); return 0.032 - (b - a) + (a > 0.24 ? 0.2 : 0); };
    const legCells = cells(spread(14, [0, -0.12, 0], [0.13, 0.2, 0.13], 0.6));
    return {
      form: "mammal", trait: "long lashes and the best view in the class", hipY: 0.56, neck: [0, 0.92, 0.05],
      tint: { base, acc, dark, grain: 0.1 },
      body: { blobs: [E([0, 0.2, 0], [0.34, 0.33, 0.3]), C([0, 0.36, 0.0], [0, 0.96, 0.05], 0.21, 0.145, { k: 0.2 })], paint: (x, y, z) => { const t = blobDist(E([0, 0.13, 0.32], [0.2, 0.26, 0.2]), x, y, z); return [t, Math.max(patch(x, y, z), 0.03 - t, 0.02 - Math.abs(y - 0.84) + 0.02), none]; } },
      head: { blobs: [E([0, 0.3, -0.02], [0.37, 0.34, 0.34]), C([0, 0.18, 0.16], [0, 0.11, 0.36], 0.215, 0.185, { k: 0.12 }), E([0.09, 0.13, 0.48], [0.09, 0.07, 0.07], { m: true, k: 0.06 })], paint: (x, y, z) => [y - 0.235 + (z < 0.1 ? (0.1 - z) * 3 : 0), Math.max(Math.min(Math.hypot(Math.abs(x) - 0.21, y - 0.56, z - 0.08) - 0.075, Math.hypot(x, y - 0.62, z - 0.12) - 0.06), -z), none] },
      eye: { x: 0.215, y: 0.34, r: [0.095, 0.12], iris: 0x5a3a1c, skin: base, big: 0.86, turn: 0.3 },
      face: { mx: [0, 0.055, 0.11], brow: null, cheek: [0.27, 0.2, 0.06], cat: 0, ink: 0 },
      nose: undefined,
      arm: arm([0.27, 0.34, 0.06], { r: 0.095, rest: 0.42, fore: { ...paw(0.09, 0.95), paint: (x, y) => [none, y + 0.13, none] }, tint: { dark: 0x6b4226 } }),
      leg: { at: [0.17, -0.02, 0.0], part: { ...hoof(0.54, 0.115), paint: (x, y, z) => { const [a, b] = legCells(x, y, z); return [none, Math.min(y + 0.39, Math.max(0.03 - (b - a), -0.24 - y)), none]; } }, tint: { dark: 0x8a5428 } },
      ear: { at: [0.32, 0.42, -0.06], part: { blobs: [C([0, 0, 0], [0.24, 0.07, 0], 0.055, 0.075, { k: 0.05 }), C([0.24, 0.07, 0], [0.33, 0.1, 0], 0.07, 0.02, { k: 0.04 }), E([0.17, 0.05, 0.1], [0.12, 0.045, 0.06], { sub: true, k: 0.04, rot: [0, 0, 0.28] })], paint: only(near(E([0.17, 0.05, 0.07], [0.12, 0.045, 0.07], { rot: [0, 0, 0.28] }))) }, tint: { base, acc: 0xf7c9b0 } },
      tail: { at: [0, 0.2, -0.27], part: { blobs: [C([0, 0, 0], [0.04, -0.2, -0.13], 0.035, 0.026), E([0.05, -0.28, -0.15], [0.055, 0.1, 0.055], { k: 0.04 })], paint: (x, y) => [none, y + 0.2, none] }, tint: { dark: 0x6b4226 } },
      onHead: [
        { key: "horn", at: [0.13, 0.58, -0.04], mirror: true, tint: { base, dark: 0x6b4226, grain: 0.1 }, part: { blobs: [C([0, -0.04, 0], [0.035, 0.15, -0.01], 0.05, 0.036), E([0.04, 0.19, -0.01], [0.062, 0.058, 0.062], { k: 0.025 })], paint: (x, y) => [none, 0.135 - y, none] } },
        { key: "mane", at: [0, 0, 0], tint: { base: 0x8a5428, grain: 0.2, grainDir: [20, 60, 60] }, part: { blobs: [C([0, 0.56, -0.12], [0, 0.3, -0.33], 0.07, 0.07), C([0, 0.3, -0.33], [0, 0.06, -0.27], 0.07, 0.05)], bump: (x, y) => Math.sin(y * 46) * 0.012 } },
        { key: "nostril", at: [0.075, 0.165, 0.548], mirror: true, fine: true, tint: { base: 0x7a4a34, grain: 0 }, part: { blobs: [E([0, 0, 0], [0.02, 0.028, 0.012])] } },
      ],
      onBody: [{ key: "neckmane", at: [0, 0, 0], tint: { base: 0x8a5428, grain: 0.2, grainDir: [20, 60, 60] }, part: { blobs: [C([0, 0.94, -0.11], [0, 0.42, -0.22], 0.055, 0.045)], bump: (x, y) => Math.sin(y * 46) * 0.012 } }],
      scarf: { y: 0.46, r: 0.215, thick: 0.068, sz: 0.98, z: 0.0 },
    };
  },
  // ------------------------------------------------------------------ Kara: strong legs, warm eyes, a joey on board
  kangaroo: (base, acc) => {
    const dark = deepen(base, 0.4);
    return {
      form: "mammal", trait: "a joey peeking out of her pocket", hipY: 0.5, neck: [0, 0.68, 0.06],
      tint: { base, acc, dark, grain: 0.14 },
      body: { blobs: [E([0, 0.42, 0.02], [0.26, 0.32, 0.24]), E([0, 0.08, 0], [0.38, 0.34, 0.35], { k: 0.24 }), E([0, 0.07, 0.3], [0.25, 0.2, 0.14], { k: 0.08 })], paint: (x, y, z) => [blobDist(E([0, 0.24, 0.34], [0.23, 0.42, 0.26]), x, y, z), none, none] },
      head: { blobs: [E([0, 0.34, -0.02], [0.4, 0.37, 0.37]), C([0, 0.25, 0.2], [0, 0.185, 0.43], 0.22, 0.14, { k: 0.14 })], paint: only((x, y, z) => Math.max(y - 0.2 + Math.abs(x) * 0.05, 0.02 - z)) },
      eye: { x: 0.225, y: 0.36, r: [0.1, 0.13], iris: 0x6a3f1a, skin: base, big: 0.84, turn: 0.22 },
      face: { mx: [0, 0.135, 0.085], brow: [0.225, 0.555, 0.055], cheek: [0.3, 0.2, 0.07], cat: 1, ink: 0.2 },
      nose: { y: 0.255, r: [0.075, 0.05, 0.05], c: 0x33201d },
      arm: arm([0.235, 0.5, 0.08], { r: 0.082, len: 0.13, rest: 0.35, s: 1.05, fore: { ...paw(0.08, 1.05), paint: (x, y) => [none, y + 0.11, none] } }),
      leg: { at: [0.25, 0.0, 0.0], part: { blobs: [E([0.02, -0.06, 0.03], [0.17, 0.25, 0.23], { k: 0.1 }), C([0.03, -0.24, -0.04], [0.03, -0.4, -0.05], 0.1, 0.08, { k: 0.08 }), C([0.03, -0.42, -0.05], [0.05, -0.43, 0.34], 0.075, 0.085, { k: 0.07 }), C([0.05, -0.36, 0.45], [0.05, -0.44, 0.45], 0.012, 0.012, { sub: true, k: 0.03 })], paint: (x, y, z) => [none, Math.max(0.25 - z, y + 0.3), none] }, tint: { dark } },
      ear: { at: [0.19, 0.64, -0.06], part: { blobs: [C([0, 0, 0], [0.09, 0.24, 0], 0.07, 0.1, { k: 0.05 }), C([0.09, 0.24, 0], [0.14, 0.4, 0], 0.1, 0.022, { k: 0.06 }), C([0.03, 0.08, 0.11], [0.1, 0.28, 0.09], 0.05, 0.04, { sub: true, k: 0.05 })], paint: only(near(C([0.03, 0.09, 0.08], [0.1, 0.29, 0.06], 0.055, 0.034))) }, tint: { base, acc: 0xf6b9a6 } },
      tail: { at: [0, 0.0, -0.26], part: { blobs: [C([0, 0.02, 0.04], [0.16, -0.26, -0.3], 0.18, 0.115, { k: 0.1 }), C([0.16, -0.26, -0.3], [0.48, -0.36, -0.34], 0.115, 0.075, { k: 0.1 }), C([0.48, -0.36, -0.34], [0.72, -0.22, -0.28], 0.075, 0.035, { k: 0.08 })], paint: (x) => [none, 0.55 - x, none] }, tint: { dark } },
      onBody: [{ key: "lip", at: [0, 0, 0], tint: { base: deepen(acc, 0.1), grain: 0.1 }, part: { blobs: [C([0, 0.205, 0.415], [0.2, 0.245, 0.3], 0.03, 0.022, { m: true, k: 0.03 })] } }, { key: "joey", at: [0, 0.31, 0.345], tag: "joey", fine: true, tint: { base: shade(base, 0.22), acc: 0xf6b9a6, dark: 0x2a1a1a, grain: 0.1 }, part: { blobs: [E([0, 0, 0], [0.115, 0.1, 0.095]), E([0, -0.03, 0.075], [0.05, 0.036, 0.04], { k: 0.04 }), C([0.06, 0.07, -0.01], [0.1, 0.2, -0.02], 0.036, 0.026, { m: true, k: 0.03 }), C([0.055, -0.09, 0.05], [0.06, -0.11, 0.09], 0.035, 0.035, { m: true, k: 0.02 })], paint: (x, y, z) => [Math.max(near(C([0.07, 0.1, 0.02], [0.1, 0.18, 0.01], 0.018, 0.012, { m: true }))(x, y, z), -z - 0.01), z > 0.04 ? Math.min(Math.hypot(Math.abs(x) - 0.05, y - 0.02) - 0.017, Math.hypot(x * 0.8, y + 0.014) - 0.012 + (z < 0.1 ? 1 : 0)) : none, none] } }],
      scarf: { y: 0.67, r: 0.2, thick: 0.062, sz: 0.98, z: 0.04 },
    };
  },
  // ------------------------------------------------------------------ Momo: heart face, dish ears, a curl for a tail
  monkey: (base, acc) => {
    const mask: Field = (x, y, z) => {
      const eyes = blobDist(E([0.19, 0.42, 0.42], [0.21, 0.23, 0.3], { m: true }), x, y, z);
      const muz = blobDist(E([0, 0.2, 0.42], [0.31, 0.19, 0.32]), x, y, z);
      const h = Math.max(0.08 - Math.abs(eyes - muz), 0) / 0.08;
      return Math.max(Math.min(eyes, muz) - h * h * 0.02, -z);
    };
    return {
      form: "mammal", trait: "a heart-shaped face and a cheeky grin", hipY: 0.42, neck: [0, 0.52, 0.02],
      tint: { base, acc, grain: 0.18 },
      body: { blobs: [E([0, 0.28, 0], [0.31, 0.33, 0.28]), E([0, 0.1, 0.02], [0.33, 0.26, 0.31], { k: 0.18 })], paint: only(near(E([0, 0.18, 0.34], [0.22, 0.27, 0.24]))) },
      head: { blobs: [E([0, 0.43, -0.02], [0.51, 0.45, 0.45]), E([0, 0.2, 0.25], [0.32, 0.2, 0.24], { k: 0.14 })], paint: only(mask) },
      eye: { x: 0.185, y: 0.42, r: [0.11, 0.135], iris: 0x8a5a24, skin: acc },
      face: { mx: [0, 0.165, 0.15], brow: [0.19, 0.625, 0.06], cheek: [0.33, 0.26, 0.075], cat: 0, ink: 0 },
      nose: { y: 0.275, r: [0.055, 0.03, 0.03], c: deepen(acc, 0.45), dz: -0.008 },
      arm: arm([0.28, 0.4, 0.04], { r: 0.09, len: 0.2, rest: 0.5, fore: { blobs: [C([0, 0.03, 0], [0.01, -0.16, 0.01], 0.084, 0.08), E([0.01, -0.22, 0.02], [0.092, 0.085, 0.07], { k: 0.04 }), ...[-0.055, -0.005, 0.045].map((x) => C([x + 0.01, -0.27, 0.03], [x * 1.25 + 0.01, -0.33, 0.045], 0.03, 0.028, { k: 0.02 })), C([-0.07, -0.21, 0.05], [-0.13, -0.25, 0.09], 0.03, 0.027, { k: 0.025 })], paint: only((x, y) => y + 0.175) } }),
      leg: { at: [0.17, -0.02, 0.02], part: { ...leg(0.4, 0.125, [0.145, 0.095, 0.235]), paint: only((x, y) => y + 0.29) } },
      ear: { at: [0.47, 0.36, -0.04], part: { blobs: [E([0.12, 0.02, 0], [0.19, 0.2, 0.085]), E([0.13, 0.02, 0.1], [0.12, 0.13, 0.055], { sub: true, k: 0.05 })], paint: only(near(E([0.13, 0.02, 0.08], [0.13, 0.14, 0.09]))) }, tint: { base, acc } },
      tail: { at: [0, 0.02, -0.26], part: { blobs: curlTail(), }, },
      onHead: [{ key: "hair", at: [0, 0.86, 0.02], tint: { base, grain: 0.2, fuzz: 0.4 }, part: { blobs: [C([0, -0.05, 0.02], [0.05, 0.13, 0.07], 0.08, 0.02), C([-0.06, -0.05, 0], [-0.1, 0.1, 0.04], 0.07, 0.018, { k: 0.03 }), C([0.07, -0.05, 0], [0.15, 0.07, 0.03], 0.065, 0.018, { k: 0.03 })] } }],
      scarf: { y: 0.51, r: 0.25, thick: 0.066, sz: 0.95 },
    };
  },
  // ------------------------------------------------------------------ Ziggy: bold stripes, brush mane, velvet nose
  zebra: (base) => {
    const dark = 0x2b2a3a, muzzle = 0x5b5468;
    const stripe = (v: number, w: number) => Math.abs(((((v % 1) + 1) % 1) - 0.5)) * -1 + 0.5 - w;
    return {
      form: "mammal", trait: "a brush-cut mane and stripes nobody else has", hipY: 0.5, neck: [0, 0.62, 0.03],
      tint: { base, acc: base, dark, grain: 0.08 },
      body: { blobs: [E([0, 0.22, 0], [0.33, 0.33, 0.3]), C([0, 0.4, 0], [0, 0.66, 0.04], 0.2, 0.165, { k: 0.16 })], paint: (x, y, z) => { const t = Math.max(blobDist(E([0, 0.12, 0.34], [0.12, 0.2, 0.24]), x, y, z)); return [none, Math.max(0.15 * stripe(y * 6.2 + Math.abs(x) * 1.4 + Math.sin(x * 7) * 0.08, 0.24), 0.02 - t), none]; } },
      head: { blobs: [E([0, 0.38, -0.02], [0.4, 0.38, 0.38]), C([0, 0.24, 0.18], [0, 0.17, 0.42], 0.235, 0.195, { k: 0.14 })], paint: (x, y, z) => { const snout = 0.37 - z + (y - 0.2) * 0.45; const v = Math.abs(x) * 5.2 + (y - 0.4) * (y > 0.4 ? -1.2 : 2.2) ; return [none, Math.max(0.17 * stripe(v + 0.52, 0.22), 0.12 - snout, 0.03 - blobDist(E([0.215, 0.36, 0.3], [0.13, 0.15, 0.2], { m: true }), x, y, z)), snout]; } },
      headTint: { third: muzzle },
      eye: { x: 0.215, y: 0.385, r: [0.1, 0.13], iris: 0x35507a, skin: base, turn: 0.28 },
      face: { mx: [0, 0.095, 0.12], brow: null, cheek: [0.29, 0.22, 0.06], cat: 0, ink: 0 },
      arm: arm([0.26, 0.38, 0.05], { r: 0.095, rest: 0.42, fore: { ...paw(0.09, 0.98), paint: (x, y) => [none, Math.min(y + 0.115, Math.abs(y + 0.03) - 0.022), none] } }),
      leg: { at: [0.17, -0.02, 0.01], part: { ...hoof(0.48, 0.12), paint: (x, y) => [none, Math.min(y + 0.34, Math.abs(y + 0.12) - 0.028, Math.abs(y + 0.23) - 0.024), none] }, tint: { dark } },
      ear: { at: [0.25, 0.68, -0.06], part: { blobs: [C([0, 0, 0], [0.05, 0.17, 0], 0.075, 0.075, { k: 0.05 }), C([0.05, 0.17, 0], [0.07, 0.27, 0], 0.07, 0.02, { k: 0.05 }), C([0.02, 0.05, 0.1], [0.05, 0.18, 0.08], 0.045, 0.03, { sub: true, k: 0.04 })], paint: (x, y, z) => [near(C([0.02, 0.06, 0.07], [0.05, 0.18, 0.05], 0.048, 0.024))(x, y, z), 0.2 - y, none] }, tint: { base, acc: 0xf3b8bd, dark } },
      tail: { at: [0, 0.2, -0.27], part: { blobs: [C([0, 0, 0], [0.05, -0.18, -0.13], 0.036, 0.028), E([0.06, -0.27, -0.15], [0.06, 0.11, 0.06], { k: 0.04 })], paint: (x, y) => [none, Math.min(y + 0.18, Math.abs(y + 0.08) - 0.02), none] } },
      onHead: [
        { key: "mane", at: [0, 0, 0], tint: { base: dark, acc: base, grain: 0.15, grainDir: [50, 14, 50] }, part: { blobs: [E([0, 0.8, 0.1], [0.075, 0.13, 0.13], { k: 0.05 }), E([0, 0.79, -0.1], [0.075, 0.16, 0.15], { k: 0.05 }), E([0, 0.62, -0.3], [0.07, 0.17, 0.15], { k: 0.05 }), E([0, 0.38, -0.38], [0.06, 0.2, 0.11], { k: 0.05 })], bump: (x, y, z) => Math.sin(Math.atan2(y - 0.35, z) * 26) * 0.011, paint: only((x, y, z) => 0.05 * (0.3 - Math.abs(Math.sin(Math.atan2(y - 0.35, z) * 4.2)))) } },
        { key: "nostril", at: [0.085, 0.215, 0.6], mirror: true, fine: true, tint: { base: 0x2f2a3a, grain: 0 }, part: { blobs: [E([0, 0, 0], [0.022, 0.03, 0.014])] } },
      ],
      scarf: { y: 0.55, r: 0.215, thick: 0.066, sz: 0.98, z: 0.02 },
    };
  },
  // ------------------------------------------------------------------ Coco: long gentle grin, two wonky teeth
  crocodile: (base, acc) => {
    const dark = deepen(base, 0.36);
    return {
      form: "reptile", trait: "a very long smile with very few teeth", hipY: 0.42, neck: [0, 0.54, 0.02],
      tint: { base, acc, dark, gloss: 0.24, grain: 0.07, grainDir: [30, 30, 30], fuzz: 0.28, pat: [1, 0.12] },
      headTint: { pat: [5, 1] },
      body: { blobs: [E([0, 0.3, 0], [0.33, 0.34, 0.3]), E([0, 0.08, 0.02], [0.4, 0.3, 0.36], { k: 0.2 })], paint: (x, y, z) => { const t = blobDist(E([0, 0.18, 0.4], [0.26, 0.42, 0.28]), x, y, z); return [t, none, none]; } },
      head: {
        blobs: [E([0, 0.32, -0.06], [0.44, 0.33, 0.38]), E([0, 0.24, 0.34], [0.32, 0.145, 0.34], { k: 0.16 }), E([0, 0.25, 0.56], [0.27, 0.125, 0.17], { k: 0.1 }), E([0.1, 0.34, 0.62], [0.07, 0.055, 0.07], { m: true, k: 0.05 }), E([0.2, 0.55, 0.04], [0.165, 0.165, 0.15], { m: true, k: 0.07 }), E([0, 0.12, 0.26], [0.33, 0.12, 0.34], { k: 0.12 })],
        paint: (x, y, z) => { const lip = 0.175 + 0.1 * smooth(0.2, 0.42, Math.abs(x)) * (z > 0 ? 1 : 0) - 0.02 * Math.cos(z * 16) * (z > 0.1 ? 1 : 0); return [y - lip, none, none]; },
      },
      eye: { x: 0.2, y: 0.565, r: [0.105, 0.118], iris: 0xd99a1c, skin: base, turn: 0.08 },
      face: { mx: [0, 0, 0], brow: null, cheek: [0.35, 0.29, 0.065], cat: 0, ink: 0 },
      arm: arm([0.3, 0.42, 0.05], { r: 0.098, rest: 0.48, tint: { dark } }),
      leg: { at: [0.23, -0.02, 0.02], part: { ...leg(0.4, 0.15, [0.17, 0.1, 0.24]), paint: () => [none, none, none] } },
      tail: { at: [0, -0.02, -0.28], part: { blobs: [C([0, 0.02, 0.04], [0.2, -0.16, -0.26], 0.19, 0.14, { k: 0.1 }), C([0.2, -0.16, -0.26], [0.56, -0.24, -0.26], 0.14, 0.085, { k: 0.1 }), C([0.56, -0.24, -0.26], [0.84, -0.12, -0.18], 0.085, 0.025, { k: 0.08 }), ...[[0.1, 0.05, -0.12], [0.24, 0.0, -0.24], [0.4, -0.06, -0.27], [0.55, -0.12, -0.27]].map(([x, y, z], i) => C([x, y, z], [x + 0.03, y + 0.1 - i * 0.012, z - 0.02], 0.05 - i * 0.005, 0.012, { k: 0.03 }))] } },
      onHead: [
        { key: "nostril", at: [0.1, 0.375, 0.672], mirror: true, fine: true, tint: { base: dark, grain: 0 }, part: { blobs: [E([0, 0, 0], [0.024, 0.017, 0.018])] } },
        { key: "tooth", at: [0.17, 0.152, 0.65], mirror: true, fine: true, tint: { base: 0xffffff, grain: 0, gloss: 0.5 }, part: { blobs: [C([0, 0.02, 0], [0.004, -0.035, 0.006], 0.026, 0.01)] } },
        { key: "tooth2", at: [0.28, 0.17, 0.46], mirror: true, fine: true, tint: { base: 0xffffff, grain: 0, gloss: 0.5 }, part: { blobs: [C([0, 0.02, 0], [0.006, -0.025, 0.003], 0.021, 0.008)] } },
      ],
      onBody: [{ key: "ridge", at: [0, 0, 0], tint: { base: dark, gloss: 0.25 }, part: { blobs: [0.5, 0.34, 0.16].map((y, i) => C([0, y, -0.25 - i * 0.05], [0, y + 0.05, -0.38 - i * 0.05], 0.06, 0.015, { k: 0.02 })) } }],
      scarf: { y: 0.55, r: 0.265, thick: 0.068, sz: 0.95 },
    };
  },
  // ------------------------------------------------------------------ Corbin: scruffy crest, strong beak, kind frown
  crow: (base, acc) => {
    const o = feathered(base, acc, { trait: "a scruffy crest and a pocketful of bread", hipY: 0.36, plump: 0.92, headR: [0.45, 0.42, 0.42], iris: 0x3aa0c9, beak: beakS(0.11, 0.3, 0.1, 0.12), beakC: 0x2a3044, legC: 0x59627a, wingT: { base: deepen(base, 0.2), acc: shade(base, 0.22), dark: deepen(base, 0.42) }, breast: true, eyeR: [0.115, 0.135], legH: 0.32 });
    return {
      ...o,
      tail: { at: [0, 0.06, -0.3], part: { blobs: [-1.5, -0.5, 0.5, 1.5].map((i) => C([i * 0.03, 0, 0], [i * 0.085, -0.12, -0.36], 0.055, 0.045, { k: 0.02 })) }, tint: { base: deepen(base, 0.3) } },
      onHead: [{ key: "crest", at: [0, 0.76, 0], tint: { base: deepen(base, 0.15), grain: 0.2, fuzz: 0.5 }, part: { blobs: [[-0.12, 0.13, -0.12], [-0.02, 0.2, -0.16], [0.09, 0.15, -0.1], [0.17, 0.05, -0.12]].map(([x, y, z]) => C([x * 0.45, -0.04, 0], [x, y, z], 0.07, 0.016, { k: 0.03 })) } }],
      onBody: [{ key: "bread", at: [0.33, 0.12, 0.3], fine: true, tag: "bread", tint: { base: 0xf3d3a0, acc: 0xc98545, grain: 0.12, grainDir: [40, 40, 40] }, part: { blobs: [E([0, 0, 0], [0.09, 0.06, 0.05]), E([0.045, 0.05, 0], [0.05, 0.036, 0.046], { m: true, k: 0.02 })], paint: only((x, y, z) => 0.026 - z) } }],
    };
  },
  // ------------------------------------------------------------------ Polly: rainbow feathers, never stops chatting
  parrot: (base, acc) => {
    const o = feathered(base, acc, { trait: "rainbow wings and a story for everyone", hipY: 0.34, plump: 0.92, headR: [0.46, 0.44, 0.42], iris: 0xc26a10, beak: beakS(0.13, 0.27, 0.145, 0.17), beakC: 0x3c3a4c, legC: 0x7a7688, wingT: { base: 0x2f6fe8, acc: 0xffd23f, dark: 0x1b3f9f }, breast: true, eyeR: [0.1, 0.12], legH: 0.28 });
    return {
      ...o,
      head: { ...o.head!, paint: (x, y, z) => [Math.max(blobDist(E([0.21, 0.36, 0.34], [0.19, 0.22, 0.24], { m: true }), x, y, z), -z), none, Math.max(0.62 - y + Math.abs(x) * 0.2, 0.05 - z)] },
      headTint: { acc: 0xfffaf0, third: 0xf0483e },
      eye: { ...o.eye, skin: 0xfffaf0, y: 0.4 },
      tail: { at: [0, 0.04, -0.28], part: { blobs: [[-0.09, 0], [0, 1], [0.09, 0]].map(([x, l]) => C([x * 0.6, 0, 0], [x * 1.5, -0.34 - l * 0.08, -0.3], 0.06, 0.036, { k: 0.015 })), paint: (x) => [x + 0.05, none, 0.05 - x] }, tint: { base: 0xf0483e, acc: 0x2f6fe8, third: 0xffd23f } },
      onHead: [{ key: "crest", at: [0, 0.78, 0.02], tint: { base: 0xffd23f, dark: 0xf0483e, grain: 0.1, fuzz: 0.4 }, part: { blobs: [[-0.07, 0.17, -0.05], [0.03, 0.26, -0.08], [0.13, 0.19, -0.1]].map(([x, y, z]) => C([x * 0.3, -0.05, 0], [x, y, z], 0.055, 0.042, { k: 0.02 })), paint: (x, y) => [none, 0.13 - y, none] } }],
    };
  },
};

function finPart(l: number, w: number): Part {
  return { blobs: [E([0.03, -l * 0.55, 0], [0.045, l * 0.55, w], { rot: [0.35, 0, 0.1] }), E([0.03, -l * 0.35, -0.06], [0.04, l * 0.4, w * 0.8], { k: 0.05, rot: [0.9, 0, 0.1] })], paint: (x, y, z) => [Math.abs(Math.sin(Math.atan2(z + 0.02, -y + 0.06) * 12)) - 0.22 + (y > -0.08 ? 1 : 0), l * 0.82 - Math.hypot(y, z * 1.1), none] };
}
function curlTail(): Blob[] {
  const pts: V3[] = [[0, 0, 0], [0.18, -0.02, -0.2]];
  for (let i = 0; i <= 9; i++) {
    const a = -1.7 + i * 0.62, r = 0.24 - i * 0.017;
    pts.push([0.45 + Math.cos(a) * r, 0.3 + Math.sin(a) * r, -0.24 + i * 0.012]);
  }
  return pts.slice(1).map((p, i) => C(pts[i], p, 0.055 - i * 0.0012, 0.054 - i * 0.0012, { k: 0.02 }));
}
/** soft pebble spots for reptile arms and legs */
function spots(gap: number, r: number) {
  return (x: number, y: number, z: number): V3 => {
    const a = Math.atan2(x, z) * 0.13, row = Math.round(y / gap), u = a + (row % 2 ? gap / 2 : 0);
    return [none, Math.hypot(u - Math.round(u / gap) * gap, y - row * gap) - r * 0.62, none];
  };
}
type Bird = { trait: string; hipY: number; plump: number; headR: V3; iris: number; beak: { upper: Part; lower: Part }; beakC: number; legC: number; wingT: Partial<Tint>; breast: boolean; eyeR: [number, number]; legH?: number };
/** the shared songbird body: one flowing pear shape, so head and body never read as two balls */
function feathered(base: number, acc: number, o: Bird): Design {
  const p = o.plump;
  const [hx, hy, hz] = o.headR;
  const light = lum(base) > 0.85;
  return {
    form: "bird", trait: o.trait, hipY: o.hipY, neck: [0, 0.5, 0.02],
    tint: { base, acc, dark: deepen(base, 0.2), grain: 0.12, grainDir: [34, 15, 34], fuzz: light ? 0.3 : 0.45 },
    body: {
      blobs: [E([0, 0.2, 0], [0.42 * p, 0.36, 0.38 * p]), C([0, 0.3, 0], [0, 0.62, 0.02], 0.34 * p, 0.3, { k: 0.2 })],
      paint: (x, y, z) => [o.breast ? blobDist(E([0, 0.2, 0.42], [0.33 * p, 0.44, 0.34]), x, y, z) + Math.cos(x * 40) * 0.008 : none, none, none],
    },
    head: { blobs: [E([0, 0.36, 0], [hx, hy, hz]), C([0, 0.2, 0], [0, 0.02, 0], 0.33, 0.33, { k: 0.2 })], paint: (x, y, z) => [o.breast ? Math.max(blobDist(E([0.17, 0.2, 0.36], [0.25, 0.22, 0.26], { m: true }), x, y, z), -z) : none, none, none] },
    eye: { x: 0.215, y: 0.37, r: o.eyeR, iris: o.iris, skin: base, turn: 0.2 },
    face: { mx: [0, 0, 0], brow: [0.215, 0.575, 0.05], cheek: [0.34, 0.205, 0.08], cat: 0, ink: 0 },
    beak: { at: [0, 0.255, hz * 0.93], ...o.beak, c: o.beakC, c2: deepen(o.beakC, 0.14) },
    arm: { at: [0.37 * p, 0.4, -0.01], rest: 0.2, upper: wing(), elbow: [0.1, -0.4, 0], hand: [0.03, 0, 0.12], tint: o.wingT },
    leg: { at: [0.14, -0.06, 0.05], part: birdLeg((o.legH ?? o.hipY - 0.04) - 0.02), tint: { base: o.legC, grain: 0, gloss: 0.3 } },
    scarf: { y: 0.56, r: 0.31, thick: 0.066, sz: 0.97, z: 0.02 },
  };
}
