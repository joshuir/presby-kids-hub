/** Mascot kinds and colours. Kept apart from the shapes so ordinary pages can use it without loading any 3D code. */

export type Kind =
  | "lamb" | "lion" | "owl" | "bear" | "dove" | "fox" | "bird" | "whale" | "fish" | "bee" | "turtle" | "bunny"
  | "giraffe" | "kangaroo" | "monkey" | "zebra" | "crocodile" | "crow" | "parrot";

export const hex = (c: string) => parseInt(c.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
export const shade = (c: number, k: number) => {
  const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};
/**
 * Refined shades for the mascots' own starter colours. A mascot that still has the colours it was first given in the
 * content manager gets these richer versions; any other colour (picked by a child or by staff) is used exactly as is.
 */
export const FINE: Record<string, [number, number]> = {
  "lamb#F8FAFC#FBCFE8": [0xfff6ea, 0xf7d2c0], "lion#F59E0B#FDE68A": [0xffb02e, 0xffedc4], "dove#E0F2FE#BAE6FD": [0xf4f8fe, 0xbfd8f2], "owl#A16207#FDE68A": [0xa8713c, 0xfbe6bf],
  "bear#92400E#FCD34D": [0x99603a, 0xf4d0a0], "fox#EA580C#FFEDD5": [0xf4742b, 0xfff5e8], "turtle#4ADE80#FDE68A": [0x86cf6a, 0xfbe7ae], "bunny#E5E7EB#FBCFE8": [0xd9d2de, 0xffb9c8],
  "fish#FB923C#FEF3C7": [0xff8a3a, 0xffe2a8], "bird#38BDF8#FEF3C7": [0x43b5f3, 0xfff0cf], "whale#3B82F6#E0F2FE": [0x4a86ec, 0xeef6ff], "bee#FACC15#FEF9C3": [0xffc92e, 0xfff3c9],
  "giraffe#F6C453#FEF3C7": [0xffcf62, 0xfff1d2], "monkey#8B5A3C#E8C9A8": [0x8f5d3f, 0xf6d3ae], "zebra#F8FAFC#E2E8F0": [0xfdfaf5, 0xfdfaf5], "kangaroo#C98A55#F5DEC4": [0xd18f58, 0xfce6cc],
  "crow#334155#94A3B8": [0x43506e, 0x8d9dbd], "crocodile#4ADE80#DCFCE7": [0x5cc47c, 0xf1f5c8], "parrot#22C55E#FDE68A": [0x2fbf62, 0xffdf73],
};
const starter = (kind: Kind) => Object.entries(FINE).find(([k]) => k.startsWith(`${kind}#`))!;
/** still the colours this mascot was first given (an absent accent counts as its own) */
export function isStarter(kind: Kind, color: string, accent?: string) {
  const [, c, a] = starter(kind)[0].split("#");
  return color.replace("#", "").toUpperCase() === c && (!accent || accent.replace("#", "").toUpperCase() === a);
}
export function palette(kind: Kind, color: string, accent?: string): [number, number] {
  const own = starter(kind)[1];
  if (isStarter(kind, color, accent)) return own;
  return [hex(color || "#F59E0B"), accent ? hex(accent) : own[1]];
}
