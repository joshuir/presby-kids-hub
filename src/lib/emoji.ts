/** How to open the emoji keyboard on this device (phones and tablets: the keyboard's emoji key). */
export function emojiHint() {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  const touch = navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return "Tap 😀 or 🌐 on your keyboard to pick an emoji";
  if (/Android/.test(ua)) return "Tap the 😊 key on your keyboard to pick an emoji";
  if (/Mac/.test(ua)) return "Press Control + Command + Space for the emoji picker";
  if (/Windows/.test(ua)) return "Press the Windows key + . (full stop) for the emoji picker";
  return "Type or paste any emoji";
}

/* ---------- one emoji, exactly as it should be saved ---------- */

/** Text split into what a person sees as single characters: skin tones, flags and joined families stay whole. */
export function graphemes(text: string): string[] {
  return typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((x) => x.segment) : Array.from(text);
}

/** The first n characters as people count them, so an emoji at the cut is never left as half a symbol (�). */
export function clip(text: string, n: number): string {
  if (text.length <= n) return text;
  let out = "";
  for (const g of graphemes(text)) {
    if (out.length + g.length > n) break;
    out += g;
  }
  return out;
}

/** Initials for a round badge; a word that starts with an emoji shows that emoji whole. */
export function initialsOf(name: string, n = 2): string {
  return name.split(/\s+/).filter(Boolean).slice(0, n).map((w) => graphemes(w)[0]?.toUpperCase() ?? "").join("");
}

const isEmoji = (g: string) => (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g) && !/[A-Za-z0-9<>]/.test(g)) || /^[0-9#*]\uFE0F?\u20E3$/.test(g);

/** Some keyboards send "❤" without its colour marker: the same emoji must always be stored the same way. */
function whole(g: string) {
  if (/\uFE0F|\u200D|\p{Emoji_Presentation}|\p{Regional_Indicator}|\p{Emoji_Modifier}/u.test(g)) return g;
  return /^\p{Extended_Pictographic}$/u.test(g) ? `${g}\uFE0F` : g;
}

/** The first emoji in a piece of text, or "" if there is none. */
export function firstEmoji(text: string): string {
  const g = graphemes(text).find(isEmoji);
  return g ? whole(g) : "";
}

/* ---------- searching by word ---------- */

/** [emoji, search words, group] */
export type EmojiRow = [string, string, number];
let all: Promise<EmojiRow[]> | null = null;
/** the list is about 30 KB, so it is fetched only when someone opens the picker */
export const loadEmoji = () => (all ??= import("./emoji-data.json").then((m) => m.default as EmojiRow[]).catch((e) => { all = null; throw e; }));

/** the ones people here use most come first among equal matches */
const COMMON = new Set(["🙏", "❤️", "🙌", "👏", "😊", "🥰", "😂", "🔥", "🎉", "✨", "🌟", "⭐", "🌈", "🕊️", "💪", "🤗", "✝️", "📖", "⛪", "🐑", "🦁", "👍", "🎶", "😇", "🥳"]);

/** Best matches first: a whole word, then the start of a word. Every word typed has to match. */
export function searchEmoji(rows: EmojiRow[], query: string, max = 64): string[] {
  const words = query.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // numbers find the number emoji, in the order they were typed ("024" → 0️⃣ 2️⃣ 4️⃣)
  if (/^[\d\s]+$/.test(query)) return [...new Set(query.replace(/\D/g, ""))].map((d) => `${d}\uFE0F\u20E3`);
  const hits: { e: string; score: number; i: number }[] = [];
  rows.forEach(([e, w], i) => {
    const has = w.split(" ");
    let score = 0;
    for (const q of words) {
      // plurals find the singular too ("hearts")
      const alt = q.length > 3 && q.endsWith("s") ? q.slice(0, -1) : q;
      const exact = has.findIndex((h) => h === q || h === alt);
      if (exact >= 0) score += 100 - Math.min(exact, 40);
      else if (q.length > 1 && has.some((h) => h.startsWith(alt))) score += 30;
      else if (q.length === 1 && has.some((h) => h.startsWith(q))) score += 5;
      else return;
    }
    hits.push({ e, score: score + (COMMON.has(e) ? 45 : 0) - (/\p{Emoji_Modifier}/u.test(e) ? 20 : 0), i });
  });
  return hits.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, max).map((h) => h.e);
}

/** Puts an emoji where the cursor is (replacing any selected text), or says why it can't. */
export function insertAt(value: string, emoji: string, start: number, end: number, max?: number): { value: string; caret: number } | null {
  const a = Math.max(0, Math.min(start, value.length)), b = Math.max(a, Math.min(end, value.length));
  const next = value.slice(0, a) + emoji + value.slice(b);
  if (max && next.length > max) return null;
  return { value: next, caret: a + emoji.length };
}
