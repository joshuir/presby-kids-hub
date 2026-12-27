/**
 * Free-form layout for the home hero on desktop (≥1024px): every text block and image is placed on
 * a canvas by x / y (top-left, % of the canvas), width (% of the canvas width), size (zoom) and layer.
 * Phones and tablets keep the tidy stacked layout but respect "hidden".
 */
export type HeroBox = { x: number; y: number; w?: number; s?: number; z?: number; hidden?: boolean };
export type HeroLayout = Record<string, HeroBox>;

export const HERO_ELEMENTS: { id: string; label: string; kind: "text" | "image" | "chip"; resizable: "width" | "size" }[] = [
  { id: "badge", label: "Badge above the heading", kind: "chip", resizable: "size" },
  { id: "heading", label: "Heading", kind: "text", resizable: "width" },
  { id: "subtitle", label: "Subtitle", kind: "text", resizable: "width" },
  { id: "times", label: "Service times", kind: "text", resizable: "width" },
  { id: "image", label: "Main picture", kind: "image", resizable: "width" },
  { id: "logo", label: "Sticker (dove by default)", kind: "image", resizable: "width" },
  { id: "classes", label: "“9 classes” label", kind: "chip", resizable: "size" },
  { id: "teachers", label: "“Safe & trained teachers” label", kind: "chip", resizable: "size" },
  { id: "photo2", label: "Polaroid photo 1", kind: "image", resizable: "width" },
  { id: "photo3", label: "Polaroid photo 2", kind: "image", resizable: "width" },
  { id: "sticker", label: "Second sticker (sun by default)", kind: "chip", resizable: "size" },
];

/** The canvas is this shape at every desktop width, so a layout looks the same on any screen. */
export const HERO_CANVAS_RATIO = 1216 / 660;

export const DEFAULT_HERO_LAYOUT: HeroLayout = {
  badge: { x: 0, y: 8, s: 1 },
  heading: { x: 0, y: 17, w: 54, s: 1 },
  subtitle: { x: 0, y: 61, w: 42, s: 1 },
  times: { x: 0, y: 80, w: 52, s: 1 },
  image: { x: 59, y: 9, w: 34, z: 1 },
  logo: { x: 54.5, y: 2, w: 8.5, z: 3 },
  photo2: { x: 54, y: 60, w: 12, z: 2 },
  photo3: { x: 89, y: 47, w: 10.5, z: 2 },
  sticker: { x: 90, y: 1, s: 1, z: 3 },
  // small labels that used to sit on top of the picture — off by default for a cleaner look
  classes: { x: 84, y: 60, s: 1, z: 3, hidden: true },
  teachers: { x: 70, y: 72, s: 1, z: 3, hidden: true },
};

const num = (v: unknown, d: number, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

/** Saved layout merged over the defaults, with every number clamped to a sane range. */
export function resolveHeroLayout(saved?: Partial<HeroLayout> | null): HeroLayout {
  const out: HeroLayout = {};
  for (const el of HERO_ELEMENTS) {
    const d = DEFAULT_HERO_LAYOUT[el.id];
    let s = (saved?.[el.id] ?? {}) as Partial<HeroBox>;
    // the label's first default spot was under the sun sticker: a saved layout that never moved it gets the new spot
    if (el.id === "classes" && s.x === 86 && s.y === 12) s = { ...s, x: d.x, y: d.y };
    out[el.id] = {
      x: num(s.x, d.x, -10, 100),
      y: num(s.y, d.y, -10, 100),
      w: d.w !== undefined || s.w !== undefined ? num(s.w, d.w ?? 30, 4, 100) : undefined,
      s: num(s.s, d.s ?? 1, 0.4, 2.5),
      z: num(s.z, d.z ?? 2, 0, 9),
      hidden: typeof s.hidden === "boolean" ? s.hidden : !!d.hidden,
    };
  }
  return out;
}
