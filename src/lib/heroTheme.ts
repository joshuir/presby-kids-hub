/**
 * One design language for every page hero: each page gets an accent colour (from the brand
 * palette), a 3D motif and a sticker. The layout, type scale, spacing, wave and motion are shared.
 * Change a page's look here; the words and photos stay in the CMS (Website → Page heroes).
 */
export type HeroAccent = "blue" | "sun" | "coral" | "mint";
export type HeroMotif = "mixed" | "stars" | "hearts" | "bubbles" | "rings";
export type HeroSticker = "sun" | "star" | "heart" | "rainbow";

export const ACCENTS: Record<HeroAccent, { hx: string; soft: string; ink: string; three: string; tone: HeroAccent }> = {
  // hx: the accent itself · soft: the flat disc behind the art · ink: accent text on cream (AA) · three: CSS var for the 3D layer
  blue: { hx: "var(--color-blueBrand-500)", soft: "var(--color-sky-soft)", ink: "var(--color-blueBrand-700)", three: "--color-blueBrand-500", tone: "blue" },
  sun: { hx: "var(--color-sun)", soft: "var(--color-sun-soft)", ink: "#9A6400", three: "--color-sun", tone: "sun" },
  coral: { hx: "var(--color-coral)", soft: "#FFE8E1", ink: "#C2410C", three: "--color-coral", tone: "coral" },
  mint: { hx: "var(--color-mint)", soft: "#DCFCE7", ink: "#15803D", three: "--color-mint", tone: "mint" },
};

export type HeroTheme = { accent: HeroAccent; motif: HeroMotif; sticker: HeroSticker; density: number; /** the big outlined word behind the hero */ word?: string };

const THEMES: Record<string, HeroTheme> = {
  home: { accent: "blue", motif: "mixed", sticker: "sun", density: 0.9 },
  about: { accent: "blue", motif: "hearts", sticker: "heart", density: 0.8, word: "Faith" },
  classes: { accent: "sun", motif: "stars", sticker: "star", density: 0.9, word: "Learn" },
  "class-view": { accent: "sun", motif: "stars", sticker: "star", density: 0.6, word: "Learn" },
  lesson: { accent: "sun", motif: "stars", sticker: "sun", density: 0.5, word: "Grow" },
  events: { accent: "coral", motif: "rings", sticker: "star", density: 0.9, word: "Gather" },
  blog: { accent: "blue", motif: "bubbles", sticker: "rainbow", density: 0.8, word: "Stories" },
  gallery: { accent: "mint", motif: "bubbles", sticker: "sun", density: 0.8, word: "Joy" },
  resources: { accent: "mint", motif: "rings", sticker: "star", density: 0.7, word: "Vault" },
  games: { accent: "mint", motif: "stars", sticker: "star", density: 1, word: "Play" },
  mascots: { accent: "sun", motif: "stars", sticker: "star", density: 0.9, word: "Friends" },
  videos: { accent: "coral", motif: "stars", sticker: "star", density: 0.9, word: "Watch" },
  contact: { accent: "coral", motif: "hearts", sticker: "heart", density: 0.8, word: "Hello" },
  collection: { accent: "sun", motif: "hearts", sticker: "heart", density: 0.8, word: "Wear" },
  checkout: { accent: "sun", motif: "hearts", sticker: "heart", density: 0.4 },
  order: { accent: "sun", motif: "hearts", sticker: "heart", density: 0.4 },
  missing: { accent: "coral", motif: "bubbles", sticker: "star", density: 0.4 },
  // policy pages stay calm: fewer shapes, no extra stickers
  safeguarding: { accent: "blue", motif: "bubbles", sticker: "heart", density: 0.4, word: "Safe" },
  accessibility: { accent: "blue", motif: "bubbles", sticker: "star", density: 0.4, word: "Welcome" },
  privacy: { accent: "blue", motif: "bubbles", sticker: "star", density: 0.4, word: "Trust" },
  terms: { accent: "blue", motif: "bubbles", sticker: "star", density: 0.4, word: "Fair" },
  cookies: { accent: "blue", motif: "bubbles", sticker: "star", density: 0.4, word: "Choice" },
};

const FALLBACK: HeroTheme = { accent: "blue", motif: "mixed", sticker: "star", density: 0.7 };

export function heroTheme(page: string): HeroTheme {
  return THEMES[page] ?? FALLBACK;
}

/** CSS custom properties the hero and its children read (--hx, --hx-soft, --hx-ink). */
export function accentVars(a: HeroAccent): React.CSSProperties {
  const c = ACCENTS[a];
  return { "--hx": c.hx, "--hx-soft": c.soft, "--hx-ink": c.ink } as React.CSSProperties;
}
