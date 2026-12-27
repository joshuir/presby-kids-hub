import type { Difficulty } from "@/lib/cms/types";

export type GameQuestion = {
  id: string;
  story: string;
  testament: "OT" | "NT";
  ref: string;
  difficulty: Difficulty;
  question: string;
  answer: string;
  options: string[];
  explain?: string;
};

export type GameMascot = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  unlockXp: number;
  description: string;
};

export type LeaderRow = {
  id: string;
  name: string;
  mascot: string;
  mascotColor: string;
  xp: number;
  streak: number;
  achievements: string[];
  bestRound: number;
};

export type Player = {
  id: string;
  name: string;
  mascotId: string;
  mascotEmoji: string;
  mascotColor: string;
  /** belly / detail colour from the colour picker (empty = the mascot's own) */
  mascotAccent?: string;
  /** one of the 12 Children's Service mascots (src/lib/presbyMascots.ts); empty = a classic 3D mascot */
  crew?: string;
  accessory: string;
  /** emoji picked with the device's own keyboard, worn or held by the mascot */
  outfit?: { hat?: string; face?: string; neck?: string; hand?: string };
  xp: number;
  streak: number;
  lastPlayDay: string | null;
  achievements: string[];
  seen: string[];
  storyCorrect: Record<string, number>;
  bestRound: number;
  roundsPlayed: number;
  correctTotal: number;
  answeredTotal: number;
  /** learning-path progress: node id → best accuracy (0–100) */
  path?: Record<string, number>;
  /** age group — sets the daily quiz difficulty (and, once the server supports it, the team) */
  ageGroup?: AgeGroup;
  /** today's daily quiz, challenges and XP (reset each day) */
  daily?: DailyState;
};

/* ------------------------------------------------------------------ daily play (reference: the v2 Netlify site) */

export type AgeGroup = "little" | "explorers" | "champions";
export const AGE_GROUPS: { key: AgeGroup; label: string; ages: string; levels: Difficulty[] }[] = [
  { key: "little", label: "Little learners", ages: "Ages 3–6", levels: ["easy"] },
  { key: "explorers", label: "Explorers", ages: "Ages 7–9", levels: ["easy", "medium"] },
  { key: "champions", label: "Champions", ages: "Ages 10–13", levels: ["medium", "hard", "expert"] },
];

export type DailyState = { day: string; xp: number; quizDone: boolean; progress: Record<string, number>; claimed: string[] };
export const DAILY_GOALS = [
  { xp: 20, label: "Little steps" },
  { xp: 40, label: "Steady walker" },
  { xp: 60, label: "Super runner" },
];
export const DAILY_QUIZ_BONUS = 20;

/** Kinds of progress the games report (window event "cm:game-event"). */
export type GameEventKind = "order" | "spell" | "people" | "quick" | "memory" | "verse";
export const CHALLENGE_POOL: { id: GameEventKind; label: string; target: number; xp: number }[] = [
  { id: "order", label: "Put 3 Bible stories in order", target: 3, xp: 15 },
  { id: "spell", label: "Spell 4 Bible words", target: 4, xp: 15 },
  { id: "people", label: "Answer 5 Bible people questions", target: 5, xp: 15 },
  { id: "quick", label: "Get 10 right in Quick-fire 60", target: 10, xp: 15 },
  { id: "memory", label: "Finish a Memory match", target: 1, xp: 15 },
  { id: "verse", label: "Build 2 memory verses", target: 2, xp: 15 },
];

/** A number from a string (stable per day), for picking the same daily set for everyone. */
export function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Shuffle with a seed, so a day's quiz and challenges are the same on every refresh. */
export function seededShuffle<T>(arr: T[], seed: number) {
  const a = [...arr];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Today's three challenges (rotate daily). */
export function todaysChallenges(day = today()) {
  return seededShuffle(CHALLENGE_POOL, seedOf("ch" + day)).slice(0, 3);
}

/** Today's daily state, starting fresh on a new day. */
export function dailyOf(p: Player): DailyState {
  const d = today();
  return p.daily?.day === d ? p.daily : { day: d, xp: 0, quizDone: false, progress: {}, claimed: [] };
}

/** A "people" question asks who someone was ("Who…?"). */
export const isPeopleQ = (q: { question: string }) => /^who\b/i.test(q.question.trim());

/** Tell the game shell about progress (challenges listen for this). */
export function emitGameEvent(kind: GameEventKind, n = 1) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("cm:game-event", { detail: { kind, n } }));
}

/** Books of the Bible in order, for "put the stories in order". */
export const BOOKS = ["Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Psalm", "Proverbs", "Ecclesiastes", "Song of Songs", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"];
/** Position of a reference like "1 Samuel 17" or "Genesis 2–3" (book index × 1000 + chapter), or -1. */
export function refOrder(ref: string) {
  const m = ref.trim().match(/^((?:[1-3] )?[A-Za-z ]+?)\s+(\d+)/);
  if (!m) return -1;
  const b = BOOKS.indexOf(m[1].trim());
  return b < 0 ? -1 : b * 1000 + Number(m[2]);
}

export const DIFFICULTIES: { key: Difficulty; label: string; xp: number; unlockXp: number; color: string }[] = [
  { key: "easy", label: "Easy", xp: 10, unlockXp: 0, color: "#22C55E" },
  { key: "medium", label: "Medium", xp: 15, unlockXp: 100, color: "#0EA5E9" },
  { key: "hard", label: "Hard", xp: 20, unlockXp: 300, color: "#F59E0B" },
  { key: "expert", label: "Expert", xp: 30, unlockXp: 700, color: "#EF4444" },
];

export const ACCESSORIES = [
  { id: "none", label: "None", glyph: "" },
  { id: "crown", label: "Crown", glyph: "👑" },
  { id: "cap", label: "Cap", glyph: "🧢" },
  { id: "bow", label: "Bow", glyph: "🎀" },
  { id: "star", label: "Star", glyph: "⭐" },
  { id: "halo", label: "Halo", glyph: "😇" },
];

export const MASCOT_COLORS = ["#86EF99", "#00DDFF", "#F4B6C2", "#F5D33A", "#A78BFA", "#FB923C", "#F8F8F8", "#2563EB"];

export const ACHIEVEMENTS: { id: string; label: string; icon: string; desc: string }[] = [
  { id: "first-round", label: "First Steps", icon: "👣", desc: "Finish your first round" },
  { id: "perfect", label: "Perfect Round", icon: "💯", desc: "Answer every question right" },
  { id: "combo5", label: "On Fire", icon: "🔥", desc: "5 correct in a row" },
  { id: "combo10", label: "Unstoppable", icon: "⚡", desc: "10 correct in a row" },
  { id: "streak3", label: "Faithful 3", icon: "📅", desc: "Play 3 days in a row" },
  { id: "streak7", label: "Faithful Week", icon: "🗓️", desc: "Play 7 days in a row" },
  { id: "ot-explorer", label: "Old Testament Explorer", icon: "📜", desc: "Complete 3 Old Testament stories" },
  { id: "nt-explorer", label: "New Testament Explorer", icon: "✝️", desc: "Complete 3 New Testament stories" },
  { id: "xp500", label: "Scholar", icon: "🎓", desc: "Earn 500 XP" },
  { id: "xp1500", label: "Bible Champion", icon: "🏆", desc: "Earn 1,500 XP" },
  { id: "expert", label: "Expert Unlocked", icon: "🧠", desc: "Unlock Expert level" },
  { id: "all-stories", label: "Story Master", icon: "🌟", desc: "Complete every story" },
  { id: "unit-champion", label: "Unit Champion", icon: "🏅", desc: "Beat a unit challenge" },
  { id: "path-finisher", label: "Path Finisher", icon: "🗺️", desc: "Beat every unit on the path" },
];

export const STORY_DONE_AT = 5; // correct answers needed to "complete" a story

export function level(xp: number) {
  // Level n needs 100*n*(n+1)/2 XP → 0,100,300,600,1000…
  let n = 0;
  while (100 * ((n + 1) * (n + 2)) / 2 <= xp) n++;
  const cur = (100 * n * (n + 1)) / 2;
  const next = (100 * (n + 1) * (n + 2)) / 2;
  return { level: n + 1, progress: (xp - cur) / (next - cur), toNext: next - xp };
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick a round of questions, avoiding questions the player has already seen. */
export function pickRound(
  all: GameQuestion[],
  opts: { testament: "OT" | "NT" | "ALL"; difficulty: Difficulty; story?: string },
  seen: Set<string>,
  size = 10,
) {
  const pool = all.filter(
    (q) =>
      q.difficulty === opts.difficulty &&
      (opts.testament === "ALL" || q.testament === opts.testament) &&
      (!opts.story || q.story === opts.story),
  );
  let fresh = pool.filter((q) => !seen.has(q.id));
  let recycled = false;
  if (fresh.length < Math.min(size, pool.length)) {
    // Pool exhausted: start a new cycle for this pool only
    recycled = true;
    fresh = shuffle(pool);
  }
  // Spread across stories so rounds feel varied
  const byStory = new Map<string, GameQuestion[]>();
  for (const q of shuffle(fresh)) {
    byStory.set(q.story, [...(byStory.get(q.story) ?? []), q]);
  }
  const picked: GameQuestion[] = [];
  while (picked.length < size && byStory.size) {
    for (const [k, list] of byStory) {
      const q = list.shift();
      if (q) picked.push(q);
      if (!list.length) byStory.delete(k);
      if (picked.length >= size) break;
    }
  }
  return {
    questions: picked.map((q) => ({ ...q, options: shuffle(q.options) })),
    recycled,
    poolIds: pool.map((q) => q.id),
  };
}

export function newPlayer(): Player {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return {
    id: rand.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 36),
    name: "",
    mascotId: "lamb",
    mascotEmoji: "🐑",
    // empty = the mascot's own colour from the CMS (Lumi stays a white lamb until the child picks a colour)
    mascotColor: "",
    accessory: "none",
    xp: 0,
    streak: 0,
    lastPlayDay: null,
    achievements: [],
    seen: [],
    storyCorrect: {},
    bestRound: 0,
    roundsPlayed: 0,
    correctTotal: 0,
    answeredTotal: 0,
  };
}

export function updateStreak(p: Player): Player {
  const t = today();
  if (p.lastPlayDay === t) return p;
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  return { ...p, streak: p.lastPlayDay === y ? p.streak + 1 : 1, lastPlayDay: t };
}

export function evaluateAchievements(
  p: Player,
  ctx: { perfect: boolean; maxCombo: number; stories: { story: string; testament: "OT" | "NT" }[] },
) {
  const got = new Set(p.achievements);
  const add = (id: string) => got.add(id);
  if (p.roundsPlayed >= 1) add("first-round");
  if (ctx.perfect) add("perfect");
  if (ctx.maxCombo >= 5) add("combo5");
  if (ctx.maxCombo >= 10) add("combo10");
  if (p.streak >= 3) add("streak3");
  if (p.streak >= 7) add("streak7");
  if (p.xp >= 500) add("xp500");
  if (p.xp >= 1500) add("xp1500");
  if (p.xp >= 700) add("expert");
  const done = (t: "OT" | "NT") =>
    ctx.stories.filter((s) => s.testament === t && (p.storyCorrect[s.story] ?? 0) >= STORY_DONE_AT).length;
  if (done("OT") >= 3) add("ot-explorer");
  if (done("NT") >= 3) add("nt-explorer");
  if (ctx.stories.length && ctx.stories.every((s) => (p.storyCorrect[s.story] ?? 0) >= STORY_DONE_AT)) add("all-stories");
  const fresh = [...got].filter((a) => !p.achievements.includes(a));
  return { achievements: [...got], fresh };
}
