import type * as T3 from "three";

/**
 * A tiny sculpting kit. Each body part is a list of simple blobs that melt into one another (a "signed distance
 * field"), turned into one smooth skin. That is what makes a cheek flow into a muzzle or a belly into a hip, the way a
 * modelled vinyl toy does, instead of balls pushed into each other.
 *
 * Markings (tummy, mask, stripes, spots) are stored on the skin as a smooth "how far from the edge" number, so the
 * shader can draw their outline razor-sharp at any size. Soft contact shadows are baked in at the same time.
 *
 * Shapes never change with the colours a child picks, so every part is built once and shared by all copies.
 */

export type V3 = [number, number, number];
/** One blob. `m` = mirrored left/right, `k` = how softly it melts into the rest, `sub` = carve instead of add. */
export type Blob = { t: "e" | "c" | "t"; k: number; m?: boolean; sub?: boolean; d: number[]; rot?: number[] };

const euler = (rx: number, ry: number, rz: number) => {
  // inverse rotation (world → blob), row-major
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  return [c * e, a * f + b * e * d, b * f - a * e * d, -c * f, a * e - b * f * d, b * e + a * f * d, d, -b * c, a * c];
};

type Opt = { k?: number; m?: boolean; sub?: boolean; rot?: V3 };
/** ellipsoid: centre, radii */
export const E = (c: V3, r: V3 | number, o: Opt = {}): Blob => ({ t: "e", k: o.k ?? 0.08, m: o.m, sub: o.sub, d: [...c, ...(typeof r === "number" ? [r, r, r] : r)], rot: o.rot ? euler(...o.rot) : undefined });
/** tapered capsule: from a (radius ra) to b (radius rb) */
export const C = (a: V3, b: V3, ra: number, rb = ra, o: Opt = {}): Blob => ({ t: "c", k: o.k ?? 0.06, m: o.m, sub: o.sub, d: [...a, ...b, ra, rb] });
/** ring lying flat: centre, big radius, thickness, squash front to back */
export const R = (c: V3, big: number, thick: number, sz = 1, o: Opt = {}): Blob => ({ t: "t", k: o.k ?? 0.03, sub: o.sub, d: [...c, big, thick, sz] });

export function blobDist(b: Blob, x: number, y: number, z: number): number {
  if (b.m) x = Math.abs(x);
  const d = b.d;
  if (b.t === "e") {
    let px = x - d[0], py = y - d[1], pz = z - d[2];
    if (b.rot) {
      const r = b.rot;
      const qx = r[0] * px + r[1] * py + r[2] * pz, qy = r[3] * px + r[4] * py + r[5] * pz;
      pz = r[6] * px + r[7] * py + r[8] * pz;
      px = qx;
      py = qy;
    }
    const ax = px / d[3], ay = py / d[4], az = pz / d[5];
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    if (k0 < 1e-4) return -Math.min(d[3], d[4], d[5]);
    const bx = ax / d[3], by = ay / d[4], bz = az / d[5];
    return (k0 * (k0 - 1)) / Math.sqrt(bx * bx + by * by + bz * bz);
  }
  if (b.t === "c") {
    const bx = d[3] - d[0], by = d[4] - d[1], bz = d[5] - d[2], px = x - d[0], py = y - d[1], pz = z - d[2];
    const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1e-6)));
    const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - (d[6] + (d[7] - d[6]) * h);
  }
  const px = x - d[0], py = y - d[1], pz = (z - d[2]) / d[5];
  const q = Math.sqrt(px * px + pz * pz) - d[3];
  return Math.sqrt(q * q + py * py) - d[4];
}

export function field(blobs: Blob[]) {
  return (x: number, y: number, z: number) => {
    let r = 1e3;
    for (const b of blobs) {
      const d = blobDist(b, x, y, z);
      if (b.sub) {
        const h = Math.max(b.k - Math.abs(r + d), 0) / b.k;
        r = Math.max(r, -d) + h * h * b.k * 0.25;
      } else {
        const h = Math.max(b.k - Math.abs(r - d), 0) / b.k;
        r = Math.min(r, d) - h * h * b.k * 0.25;
      }
    }
    return r;
  };
}

export type Field = (x: number, y: number, z: number) => number;
/** Markings: accent, dark, third. Negative = inside the marking. */
export type Paint = (x: number, y: number, z: number) => [number, number, number];
export type Part = {
  blobs: Blob[];
  paint?: Paint;
  /** surface relief (wool curls, plates): added to the distance */
  bump?: Field;
  /** other shapes nearby that throw a soft contact shadow on this part */
  shade?: Field;
};
export type Sculpt = { geo: T3.BufferGeometry; f: Field };

const cache = new Map<string, Sculpt>();

export function sculpt(THREE: typeof T3, key: string, part: Part, want: number): Sculpt {
  const id = `${key}@${want}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const base = field(part.blobs);
  const f: Field = part.bump ? (x, y, z) => base(x, y, z) + part.bump!(x, y, z) : base;

  // bounds
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const b of part.blobs) {
    if (b.sub) continue;
    const d = b.d;
    const ext = (c: number[], r: number[]) => {
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], c[i] - r[i], b.m && i === 0 ? -c[i] - r[i] : 1e3);
        hi[i] = Math.max(hi[i], c[i] + r[i], b.m && i === 0 ? -c[i] + r[i] : -1e3);
      }
    };
    if (b.t === "e") {
      const m = Math.max(d[3], d[4], d[5]);
      ext(d.slice(0, 3), b.rot ? [m, m, m] : d.slice(3, 6));
    } else if (b.t === "c") {
      ext(d.slice(0, 3), [d[6], d[6], d[6]]);
      ext(d.slice(3, 6), [d[7], d[7], d[7]]);
    } else ext(d.slice(0, 3), [d[3] + d[4], d[4], (d[3] + d[4]) * d[5]]);
  }
  // small pieces (ears, crests, antennae, toes) get a finer mesh than the big round ones
  const cell = Math.min(want, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / (want > 0.04 ? 15 : 27));
  const pad = cell * 2 + 0.03;
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + pad * 2) / cell) + 1);
  const [nx, ny, nz] = n;
  const ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  const vals = new Float32Array(nx * ny * nz);
  // only the thin layer around the skin is worked out in full: blocks well inside or outside are filled in one go
  const B = 4, reach = B * cell * 0.5 * 1.75 * 1.5 + (part.bump ? 0.14 : 0);
  for (let K = 0; K < nz; K += B)
    for (let J = 0; J < ny; J += B)
      for (let L = 0; L < nx; L += B) {
        const mid = base(ox + (L + (B - 1) / 2) * cell, oy + (J + (B - 1) / 2) * cell, oz + (K + (B - 1) / 2) * cell);
        const far = Math.abs(mid) > reach;
        for (let k = K; k < Math.min(nz, K + B); k++)
          for (let j = J; j < Math.min(ny, J + B); j++)
            for (let l = L; l < Math.min(nx, L + B); l++) vals[l + nx * (j + ny * k)] = far ? mid : f(ox + l * cell, oy + j * cell, oz + k * cell);
      }

  // surface nets: one point per cell the skin passes through, then pulled exactly onto the skin
  const idx = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], nor: number[] = [], ink: number[] = [];
  const at = (l: number, j: number, k: number) => l + nx * (j + ny * k);
  const e = cell * 0.35;
  const grad = (x: number, y: number, z: number): V3 => {
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const m = Math.hypot(gx, gy, gz) || 1;
    return [gx / m, gy / m, gz / m];
  };
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let l = 0; l < nx - 1; l++) {
        let sx = 0, sy = 0, sz = 0, c = 0;
        const v = (a: number, b: number, d: number) => vals[at(l + a, j + b, k + d)];
        const edge = (a: number, b: number, d: number, a2: number, b2: number, d2: number) => {
          const p = v(a, b, d), q = v(a2, b2, d2);
          if (p < 0 === q < 0) return;
          const t = p / (p - q);
          sx += a + (a2 - a) * t;
          sy += b + (b2 - b) * t;
          sz += d + (d2 - d) * t;
          c++;
        };
        const s0 = v(0, 0, 0) < 0;
        if (s0 === v(1, 0, 0) < 0 && s0 === v(0, 1, 0) < 0 && s0 === v(0, 0, 1) < 0 && s0 === v(1, 1, 0) < 0 && s0 === v(1, 0, 1) < 0 && s0 === v(0, 1, 1) < 0 && s0 === v(1, 1, 1) < 0) continue;
        for (const a of [0, 1]) for (const b of [0, 1]) {
          edge(0, a, b, 1, a, b);
          edge(a, 0, b, a, 1, b);
          edge(a, b, 0, a, b, 1);
        }
        let x = ox + (l + sx / c) * cell, y = oy + (j + sy / c) * cell, z = oz + (k + sz / c) * cell;
        for (let it = 0; it < 2; it++) {
          const g = grad(x, y, z), d = Math.max(-cell * 0.6, Math.min(cell * 0.6, f(x, y, z)));
          x -= g[0] * d;
          y -= g[1] * d;
          z -= g[2] * d;
        }
        const g = grad(x, y, z);
        idx[at(l, j, k)] = pos.length / 3;
        pos.push(x, y, z);
        nor.push(...g);
        // soft contact shadow: how crowded is the space just outside the skin?
        let ao = 1;
        for (const [d, w] of [[0.05, 0.4], [0.14, 0.4], [0.3, 0.35]] as const) {
          const qx = x + g[0] * d, qy = y + g[1] * d, qz = z + g[2] * d;
          const own = d > 0.1 ? base(qx, qy, qz) : f(qx, qy, qz);
          const near = part.shade ? Math.min(own, part.shade(qx, qy, qz)) : own;
          ao -= Math.max(0, 1 - Math.max(near, 0) / d) * w;
        }
        const p = part.paint ? part.paint(x, y, z) : ([9, 9, 9] as V3);
        ink.push(p[0], p[1], p[2], Math.max(0, ao));
      }
  const tri: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => (flip ? tri.push(a, c, b, a, d, c) : tri.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let l = 1; l < nx - 1; l++) {
        const s = vals[at(l, j, k)] < 0;
        if (s !== vals[at(l + 1, j, k)] < 0) quad(idx[at(l, j - 1, k - 1)], idx[at(l, j, k - 1)], idx[at(l, j, k)], idx[at(l, j - 1, k)], !s);
        if (s !== vals[at(l, j + 1, k)] < 0) quad(idx[at(l - 1, j, k - 1)], idx[at(l - 1, j, k)], idx[at(l, j, k)], idx[at(l, j, k - 1)], !s);
        if (s !== vals[at(l, j, k + 1)] < 0) quad(idx[at(l - 1, j - 1, k)], idx[at(l, j - 1, k)], idx[at(l, j, k)], idx[at(l - 1, j, k)], !s);
      }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("ink", new THREE.Float32BufferAttribute(ink, 4));
  geo.setIndex(tri);
  const out = { geo, f };
  cache.set(id, out);
  return out;
}

/** Walk from the front (or from above) until the skin is reached: where to put an eye, a nose or a hat. */
export function hitFront(f: Field, x: number, y: number, from = 1.6): number {
  let z = from;
  for (let i = 0; i < 60; i++) {
    const d = f(x, y, z);
    if (d < 0.001) break;
    z -= d * 0.9;
    if (z < -1) return 0;
  }
  return z;
}
export function hitTop(f: Field, z = 0, from = 2.4): number {
  let y = from;
  for (let i = 0; i < 80; i++) {
    const d = f(0, y, z);
    if (d < 0.001) break;
    y -= d * 0.9;
  }
  return y;
}

/** cheap repeatable noise for patches and curls */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
/** rounded cells on a sphere-ish surface: distance to the nearest of a set of points, and to the second nearest */
export function cells(points: V3[]) {
  // only the points close to where we look are compared (they sit in a coarse grid)
  const g = 0.2, near = new Map<number, V3[]>();
  const id = (x: number, y: number, z: number) => (Math.floor(x / g) + 20) * 1600 + (Math.floor(y / g) + 20) * 40 + Math.floor(z / g) + 20;
  const list = (x: number, y: number, z: number) => {
    const k = id(x, y, z);
    let l = near.get(k);
    if (!l) {
      const c = [(Math.floor(x / g) + 0.5) * g, (Math.floor(y / g) + 0.5) * g, (Math.floor(z / g) + 0.5) * g];
      const d = points.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
      const second = [...d].sort((a, b) => a - b)[1];
      l = points.filter((_, i) => d[i] <= second + g * 1.74);
      near.set(k, l);
    }
    return l;
  };
  return (x: number, y: number, z: number): [number, number] => {
    let a = 81, b = 81;
    for (const p of list(x, y, z)) {
      const dx = x - p[0], dy = y - p[1], dz = z - p[2], d = dx * dx + dy * dy + dz * dz;
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
    return [Math.sqrt(a), Math.sqrt(b)];
  };
}
/** evenly spread points over an ellipsoid */
export const spread = (n: number, c: V3, r: V3, jitter = 0): V3[] =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2, s = Math.sqrt(1 - y * y), a = i * 2.39996 + hash(i) * jitter;
    return [c[0] + Math.cos(a) * s * r[0], c[1] + y * r[1], c[2] + Math.sin(a) * s * r[2]] as V3;
  });
