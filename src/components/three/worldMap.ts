/** Which 3D concept each page uses (kept apart from worlds.ts so pages can name their picture without loading Three.js). */
export const BASES = {
  home: "ark",
  about: "tree",
  classes: "blocks",
  "class-view": "blocks",
  lesson: "bible",
  events: "party",
  blog: "bubbles",
  gallery: "frames",
  resources: "books",
  games: "trophy",
  mascots: "crew",
  videos: "film",
  contact: "plane",
  collection: "tee",
  safeguarding: "shield",
  accessibility: "shield",
  privacy: "shield",
  terms: "shield",
  cookies: "shield",
  default: "heart",
} as const;

export const worldBase = (page: string) => BASES[(page in BASES ? page : "default") as keyof typeof BASES];

/**
 * The picture of each world, taken from the world itself in its opening pose (scripts/hero-stills). It is on the page from
 * the first paint, so a hero is never empty: not while the 3D loads, not if it can't load, not without WebGL.
 * After changing a world: node scripts/hero-stills/run.mjs
 */
export const worldStill = (page: string, small = false) => `/heroes/${worldBase(page)}${small ? "-s" : ""}.webp`;
