/**
 * Colour helpers for the clothing collection.
 * - `colourFamily(hex)`: puts any colour into one of a few families shoppers filter by (Navy, Red, Green…).
 * - `dominantColours(url)`: finds the main colours of a product photo in the browser (no server, no AI):
 *   samples the picture small, drops the background (transparent pixels and the colour of the edges), groups the
 *   rest with k-means and returns the groups biggest first, each with its family.
 */

export type Family =
  | "Black" | "White" | "Grey" | "Navy" | "Blue" | "Sky blue" | "Teal" | "Green" | "Olive" | "Yellow"
  | "Orange" | "Red" | "Maroon" | "Pink" | "Purple" | "Brown" | "Cream";

/** A representative swatch per family (filter dots, CMS suggestions). */
export const FAMILY_HEX: Record<Family, string> = {
  Black: "#111111", White: "#FAFAFA", Grey: "#9CA3AF", Navy: "#1E2A55", Blue: "#2563EB", "Sky blue": "#7DD3FC",
  Teal: "#0F9F9A", Green: "#16A34A", Olive: "#6B7A2E", Yellow: "#FACC15", Orange: "#F97316", Red: "#DC2626",
  Maroon: "#7F1D1D", Pink: "#F472B6", Purple: "#7C3AED", Brown: "#7C4A21", Cream: "#F3E9D2",
};

export function hexToRgb(hex: string): [number, number, number] {
  let h = (hex || "").replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6) || "0", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const rgbToHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

function hsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

/** The shopper-facing family of a colour. Rules on hue, saturation and lightness (stable for dark garments, unlike nearest-RGB). */
export function colourFamily(hex: string): Family {
  const [r, g, b] = hexToRgb(hex);
  const { h, s, l } = hsl(r, g, b);
  if (l < 0.07 || (l < 0.13 && s < 0.5)) return "Black";
  if (l > 0.93 && s < 0.5) return "White";
  if (s < 0.14 || (s < 0.22 && l > 0.2 && l < 0.75)) return l > 0.8 ? "White" : l < 0.2 ? "Black" : "Grey";
  // warm, light, low-saturation: cream / beige / tan
  if ((l > 0.78 && h >= 25 && h < 70 && s < 0.75) || (l > 0.64 && h >= 20 && h < 50 && s < 0.55)) return "Cream";
  if (h < 8 || h >= 345) return l < 0.32 ? "Maroon" : l > 0.72 ? "Pink" : "Red";
  if (h < 40) return l < 0.38 || (s < 0.5 && l < 0.62) ? "Brown" : "Orange";
  if (h < 66) return l < 0.35 || s < 0.4 ? (l < 0.45 ? "Olive" : "Cream") : "Yellow";
  if (h < 90) return l < 0.45 ? "Olive" : "Green";
  if (h < 165) return "Green";
  if (h < 195) return "Teal";
  if (h < 210) return l > 0.6 ? "Sky blue" : "Teal";
  if (h < 250) return l < 0.36 || (l < 0.42 && s < 0.5) ? "Navy" : l > 0.66 ? "Sky blue" : "Blue";
  if (h < 290) return l < 0.25 ? "Navy" : "Purple";
  if (h < 345) return l > 0.6 ? "Pink" : l < 0.3 ? "Maroon" : s > 0.5 ? "Pink" : "Purple";
  return "Red";
}

export type FoundColour = { hex: string; family: Family; share: number };

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.decoding = "async";
    im.onload = () => res(im);
    im.onerror = () => rej(new Error("Couldn't load that photo to read its colours."));
    im.src = url;
  });
}

/** Main colours of a garment photo, biggest first (shares add up to 1). Needs the image host to allow CORS (Supabase storage does). */
export async function dominantColours(url: string, k = 4): Promise<FoundColour[]> {
  const im = await loadImage(url);
  const S = 72;
  const ratio = im.naturalWidth / Math.max(1, im.naturalHeight);
  const w = ratio >= 1 ? S : Math.max(8, Math.round(S * ratio));
  const h = ratio >= 1 ? Math.max(8, Math.round(S / ratio)) : S;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser can't read photo colours.");
  ctx.drawImage(im, 0, 0, w, h);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    throw new Error("That photo's host doesn't allow reading its colours. Upload it to the media library first.");
  }
  // background = the typical colour along the edges (studio backdrops, white sweeps)
  const edge: number[][] = [];
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) edge.push([x, y]);
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) edge.push([x, y]);
  let br = 0, bg = 0, bb = 0, bn = 0;
  for (const [x, y] of edge) {
    const i = (y * w + x) * 4;
    if (data[i + 3] < 200) continue;
    br += data[i]; bg += data[i + 1]; bb += data[i + 2]; bn++;
  }
  const hasBg = bn > edge.length * 0.5;
  if (hasBg) { br /= bn; bg /= bn; bb /= bn; }
  const px: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (hasBg && Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 42) continue;
    px.push([r, g, b]);
  }
  if (px.length < 20) throw new Error("Couldn't find the garment in that photo (it looks like plain background).");
  // k-means (k++ seeding, a handful of rounds is plenty at this size)
  const cents: [number, number, number][] = [px[Math.floor(px.length / 2)]];
  while (cents.length < Math.min(k, px.length)) {
    let best = px[0], bd = -1;
    for (let i = 0; i < px.length; i += 3) {
      const p = px[i];
      const d = Math.min(...cents.map((c) => (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2));
      if (d > bd) { bd = d; best = p; }
    }
    cents.push([...best]);
  }
  const lab = new Int32Array(px.length);
  for (let it = 0; it < 10; it++) {
    const sum = cents.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => {
      let bi = 0, bd = Infinity;
      cents.forEach((c, j) => {
        const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2;
        if (d < bd) { bd = d; bi = j; }
      });
      lab[i] = bi;
      const s = sum[bi];
      s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    });
    sum.forEach((s, j) => { if (s[3]) cents[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const counts = cents.map(() => 0);
  lab.forEach((j) => counts[j]++);
  const found = cents
    .map((c, j) => ({ hex: rgbToHex(...c), share: counts[j] / px.length }))
    .filter((x) => x.share > 0.06)
    .sort((a, b) => b.share - a.share)
    .map((x) => ({ ...x, family: colourFamily(x.hex) }));
  // merge groups that land in the same family (shadows and highlights of one fabric)
  const merged: FoundColour[] = [];
  for (const f of found) {
    const m = merged.find((x) => x.family === f.family);
    if (m) m.share += f.share;
    else merged.push({ ...f });
  }
  return merged;
}
