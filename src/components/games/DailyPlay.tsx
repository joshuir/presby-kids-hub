"use client";

import { PresbyMascot } from "@/components/mascots/PresbyMascot";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Flame, Gift, Heart, RotateCcw, Sparkles, Target, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useMascotDoc } from "./Mascot";
import {
  AGE_GROUPS,
  DAILY_GOALS,
  DAILY_QUIZ_BONUS,
  emitGameEvent,
  isPeopleQ,
  refOrder,
  seedOf,
  seededShuffle,
  shuffle,
  today,
  todaysChallenges,
  type AgeGroup,
  type DailyState,
  type GameQuestion,
} from "./game-logic";

/*
 * Daily play, adapted from the v2 Netlify site's games page (Pip the lamb, daily quiz, today's
 * challenges, daily goal, age groups) and built on this site's own question bank. Everything is
 * stored on the device; nothing here sends a child's details anywhere.
 */

/* ------------------------------------------------------------------ Pip says hello */

/** First visit: the lamb says hello before the player picks a mascot, under the name it has in the content manager. */
export function PipWelcome({ onDone }: { onDone: () => void }) {
  const full = useMascotDoc(undefined, "lamb")?.name || "Lumi the Lamb";
  const name = full.split(" ")[0];
  return (
    <div className="mx-auto grid max-w-md place-items-center rounded-[2rem] bg-white p-6 text-center shadow-soft ring-1 ring-ink/5 sm:p-8" role="dialog" aria-labelledby="pip-hi">
      <div className="relative rounded-2xl bg-sky-soft px-5 py-3 font-bold text-ink after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-8 after:border-transparent after:border-t-sky-soft">
        <span id="pip-hi">Hi! I’m {name} the lamb. Let’s learn about God’s Word together!</span>
      </div>
      <div className="mt-4"><PresbyMascot id="lamb" pose="waving" size={190} alt={full} move="bob" eager /></div>
      <button type="button" onClick={onDone} className="btn btn-primary mt-5 w-full justify-center">Hi {name}!</button>
      <button type="button" onClick={onDone} className="mt-2 min-h-11 text-sm font-bold text-ink/55 underline underline-offset-4">Skip</button>
    </div>
  );
}

/* ------------------------------------------------------------------ age group */

export function AgePicker({ value, onChange }: { value?: AgeGroup; onChange: (a: AgeGroup) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-bold">Age group</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {AGE_GROUPS.map((g) => (
          <label key={g.key} className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl px-3 py-2 ring-1 transition", value === g.key ? "bg-blueBrand-600 text-white ring-blueBrand-600" : "bg-paper ring-ink/10 hover:bg-sky-soft")}>
            <input type="radio" name="age-group" value={g.key} checked={value === g.key} onChange={() => onChange(g.key)} className="sr-only" />
            <span className="font-extrabold">{g.label}</span>
            <span className={cn("ml-auto text-xs font-bold", value === g.key ? "text-white/80" : "text-ink/50")}>{g.ages}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ daily panel (sidebar) */

export function DailyPanel({ daily, streak, hearts, onQuiz, onClaim }: { daily: DailyState; streak: number; hearts: number; onQuiz: () => void; onClaim: (id: string, xp: number) => void }) {
  const ch = todaysChallenges(daily.day);
  const goal = DAILY_GOALS.find((g) => daily.xp < g.xp) ?? DAILY_GOALS[DAILY_GOALS.length - 1];
  const pct = Math.min(100, Math.round((daily.xp / goal.xp) * 100));
  return (
    <div className="grid gap-4" data-testid="daily-panel">
      <div className="card p-5">
        <div className="flex items-center justify-between">
          <span className="eyebrow bg-sun-soft text-[#9A6400]"><Sparkles className="h-3.5 w-3.5" aria-hidden /> Daily quiz</span>
          <span className="text-xs font-extrabold text-ink/50">+{DAILY_QUIZ_BONUS} bonus XP</span>
        </div>
        <p className="mt-3 font-display text-xl font-extrabold">{daily.quizDone ? "Done for today!" : "5 new questions"}</p>
        <p className="text-sm text-ink/60">{daily.quizDone ? "Come back tomorrow for five more." : "A fresh set every day, picked for your age group."}</p>
        <button type="button" onClick={onQuiz} disabled={daily.quizDone} className="btn btn-primary mt-4 w-full justify-center disabled:opacity-50" data-testid="daily-quiz-start">
          {daily.quizDone ? <><Check className="h-4 w-4" aria-hidden /> Completed</> : "Start"}
        </button>
      </div>

      <div className="card p-5">
        <h3 className="flex items-center gap-2 font-display text-lg font-extrabold"><Target className="h-5 w-5 text-coral" aria-hidden /> Today’s challenges</h3>
        <ul className="mt-3 grid gap-2.5">
          {ch.map((c) => {
            const n = Math.min(c.target, daily.progress[c.id] ?? 0);
            const done = n >= c.target;
            const claimed = daily.claimed.includes(c.id);
            return (
              <li key={c.id} className="rounded-2xl bg-paper p-3">
                <div className="flex items-start justify-between gap-2 text-sm font-bold">
                  <span>{c.label}</span>
                  {done && !claimed ? (
                    <button type="button" onClick={() => onClaim(c.id, c.xp)} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#58CC02] px-3 text-xs font-extrabold text-white shadow-[0_3px_0_#46A302]"><Gift className="h-3.5 w-3.5" aria-hidden /> +{c.xp}</button>
                  ) : (
                    <span className={cn("shrink-0 text-xs font-extrabold", claimed ? "text-blueBrand-700" : "text-ink/45")}>{claimed ? <span className="inline-flex items-center gap-0.5"><Check className="h-3.5 w-3.5" aria-hidden /> claimed</span> : `+${c.xp}`}</span>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label={c.label} aria-valuemin={0} aria-valuemax={c.target} aria-valuenow={n}>
                    <div className="h-full rounded-full bg-sun transition-[width] duration-500" style={{ width: `${(n / c.target) * 100}%` }} />
                  </div>
                  <span className="w-9 text-right text-xs font-extrabold text-ink/50">{n}/{c.target}</span>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs font-bold text-ink/45">New challenges every day.</p>
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-extrabold">Daily goal</h3>
            <p className="text-xs font-bold text-ink/50">{daily.xp >= DAILY_GOALS[0].xp ? `${goal.label} — keep going!` : "Reach it each day to grow your streak."}</p>
          </div>
          <div className="relative grid h-16 w-16 place-items-center">
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="4" className="text-ink/10" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#FF9600" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${pct * 0.974} 100`} />
            </svg>
            <span className="text-xs font-extrabold">{daily.xp}/{goal.xp}</span>
          </div>
        </div>
        <ul className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-extrabold">
          {DAILY_GOALS.map((g) => (
            <li key={g.xp} className={cn("rounded-xl px-1 py-2", daily.xp >= g.xp ? "bg-[#FFE9C7] text-[#9A4A00]" : "bg-paper text-ink/45")}>{g.xp} XP<br />{g.label}</li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between text-sm font-extrabold">
          <span className="flex items-center gap-1 text-[#FF9600]"><Flame className="h-4 w-4 fill-current" aria-hidden /> {streak} day streak</span>
          <span className="flex items-center gap-1 text-[#FF4B4B]" aria-label={`${hearts} hearts`}><Heart className="h-4 w-4 fill-current" aria-hidden /> {hearts}</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ daily quiz */

/** Today's five questions for an age group: same set all day, a mix of stories. */
export function dailyQuestions(all: GameQuestion[], age: AgeGroup | undefined, day = today()) {
  const levels = AGE_GROUPS.find((g) => g.key === age)?.levels ?? ["easy", "medium"];
  const pool = all.filter((q) => levels.includes(q.difficulty));
  const picked: GameQuestion[] = [];
  const stories = new Set<string>();
  for (const q of seededShuffle(pool.length >= 5 ? pool : all, seedOf(day + (age ?? "")))) {
    if (stories.has(q.story) && picked.length < 4) continue;
    picked.push(q);
    stories.add(q.story);
    if (picked.length === 5) break;
  }
  return picked.map((q) => ({ ...q, options: seededShuffle(q.options, seedOf(q.id + day)) }));
}

export function DailyQuiz({ questions, onExit, onDone }: { questions: GameQuestion[]; onExit: () => void; onDone: (correct: number) => void }) {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const q = questions[i];
  if (!q) return null;
  const answered = pick !== null;
  const ok = pick === q.answer;
  const next = () => {
    if (i + 1 >= questions.length) onDone(right);
    else {
      setI(i + 1);
      setPick(null);
    }
  };
  return (
    <div className="card mx-auto max-w-2xl p-5 sm:p-7" data-testid="daily-quiz">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onExit} aria-label="Leave the daily quiz" className="grid h-11 w-11 place-items-center rounded-full bg-paper hover:bg-ink/10"><X className="h-5 w-5" aria-hidden /></button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label="Daily quiz progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={i}>
          <div className="h-full rounded-full bg-[#58CC02] transition-[width] duration-500" style={{ width: `${(i / questions.length) * 100}%` }} />
        </div>
        <span className="text-sm font-extrabold text-ink/50">{i + 1}/{questions.length}</span>
      </div>
      <p className="mt-6 text-xs font-extrabold uppercase tracking-wider text-blueBrand-600">{q.story} · {q.ref}</p>
      <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{q.question}</h2>
      <div className="mt-5 grid gap-2.5">
        {q.options.map((o) => (
          <button
            key={o}
            type="button"
            disabled={answered}
            onClick={() => {
              setPick(o);
              if (o === q.answer) {
                setRight((r) => r + 1);
                if (isPeopleQ(q)) emitGameEvent("people");
              }
            }}
            className={cn(
              "min-h-12 rounded-2xl border-2 px-4 py-3 text-left font-bold transition",
              !answered && "border-ink/10 bg-white hover:border-blueBrand-400 hover:bg-sky-soft",
              answered && o === q.answer && "border-[#58CC02] bg-[#D7FFB8] text-[#2B6A00]",
              answered && o === pick && o !== q.answer && "border-[#FF4B4B] bg-[#FFDFE0] text-[#B91C1C]",
              answered && o !== pick && o !== q.answer && "border-ink/5 bg-paper text-ink/45",
            )}
          >
            {o}
          </button>
        ))}
      </div>
      {answered ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("mt-5 rounded-2xl p-4", ok ? "bg-[#D7FFB8]" : "bg-[#FFDFE0]")} role="status">
          <p className={cn("font-extrabold", ok ? "text-[#2B6A00]" : "text-[#B91C1C]")}>{ok ? "That’s right!" : `The answer is: ${q.answer}`}</p>
          {q.explain ? <p className="mt-1 text-sm text-ink/70">{q.explain}</p> : null}
          <button type="button" onClick={next} className="btn btn-primary mt-3">{i + 1 >= questions.length ? "Finish" : "Next"}</button>
        </motion.div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ arcade: spell it */

/** Bible names to spell: one-word answers to "Who…?" questions in the question bank. */
function spellWords(all: GameQuestion[]) {
  const seen = new Map<string, GameQuestion>();
  for (const q of all) if (isPeopleQ(q) && /^[A-Z][a-z]{2,8}$/.test(q.answer) && !seen.has(q.answer)) seen.set(q.answer, q);
  return [...seen.values()];
}

export function SpellGame({ questions, onXp }: { questions: GameQuestion[]; onXp: (xp: number) => void }) {
  const words = useMemo(() => spellWords(questions), [questions]);
  const [deck, setDeck] = useState(() => shuffle(words).slice(0, 6));
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState<number[]>([]);
  const [solved, setSolved] = useState(0);
  const q = deck[i];
  const tiles = useMemo(() => (q ? shuffle(q.answer.toUpperCase().split("").map((ch, k) => ({ ch, k }))) : []), [q]);
  if (!words.length) return <p className="text-ink/60">No words yet — ask a teacher to add Bible people questions.</p>;
  if (!q) {
    return (
      <div className="grid place-items-center py-6 text-center" role="status">
        <div className="font-display text-3xl font-extrabold">{solved} words spelled!</div>
        <button type="button" onClick={() => { setDeck(shuffle(words).slice(0, 6)); setI(0); setTyped([]); setSolved(0); }} className="btn btn-primary mt-5"><RotateCcw className="h-4 w-4" aria-hidden /> Play again</button>
      </div>
    );
  }
  const word = q.answer.toUpperCase();
  const guess = typed.map((k) => tiles[k].ch).join("");
  const full = guess.length === word.length;
  const ok = full && guess === word;
  const tap = (k: number) => {
    if (full || typed.includes(k)) return;
    const t = [...typed, k];
    setTyped(t);
    if (t.length === word.length && t.map((x) => tiles[x].ch).join("") === word) {
      setSolved((n) => n + 1);
      onXp(3);
      emitGameEvent("spell");
    }
  };
  return (
    <div className="text-center" data-testid="spell-game">
      <p className="text-sm font-bold text-ink/55">Word {i + 1} of {deck.length} · {q.story}</p>
      <p className="mx-auto mt-2 max-w-md font-display text-xl font-extrabold">{q.question}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2" aria-live="polite" aria-label={`Your answer: ${guess || "empty"}`}>
        {word.split("").map((_, k) => (
          <span key={k} className={cn("grid h-12 w-10 place-items-center rounded-xl border-b-4 font-display text-2xl font-extrabold", full ? (ok ? "border-[#46A302] bg-[#D7FFB8]" : "border-[#FF4B4B] bg-[#FFDFE0]") : "border-ink/15 bg-paper")}>{guess[k] ?? ""}</span>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {tiles.map((t, k) => (
          <button key={k} type="button" onClick={() => tap(k)} disabled={typed.includes(k) || full} aria-label={`Letter ${t.ch}`} className="grid h-12 w-12 place-items-center rounded-xl bg-white font-display text-xl font-extrabold shadow-[0_4px_0_rgba(11,21,48,.15)] ring-1 ring-ink/10 transition hover:-translate-y-0.5 disabled:opacity-30">
            {t.ch}
          </button>
        ))}
      </div>
      <div className="mt-5 flex justify-center gap-2">
        {!full ? <button type="button" onClick={() => setTyped(typed.slice(0, -1))} disabled={!typed.length} className="btn btn-ghost">Undo</button> : null}
        {full && !ok ? <button type="button" onClick={() => setTyped([])} className="btn btn-ghost">Try again</button> : null}
        {ok || (full && !ok) ? <button type="button" onClick={() => { setI(i + 1); setTyped([]); }} className="btn btn-primary">{ok ? "Next word" : "Skip"}</button> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ arcade: story order */

/** Three stories from the question bank that sit in different places in the Bible. */
function storyTrio(all: GameQuestion[]) {
  const stories = new Map<string, { story: string; ref: string; at: number }>();
  for (const q of all) if (!stories.has(q.story)) stories.set(q.story, { story: q.story, ref: q.ref, at: refOrder(q.ref) });
  const list = [...stories.values()].filter((s) => s.at >= 0);
  const pick: typeof list = [];
  for (const s of shuffle(list)) {
    if (pick.some((p) => p.at === s.at)) continue;
    pick.push(s);
    if (pick.length === 3) break;
  }
  return pick;
}

export function StoryOrder({ questions, onXp }: { questions: GameQuestion[]; onXp: (xp: number) => void }) {
  const [cards, setCards] = useState(() => shuffle(storyTrio(questions)));
  const [checked, setChecked] = useState<null | boolean>(null);
  const [rounds, setRounds] = useState(0);
  if (cards.length < 3) return <p className="text-ink/60">Not enough stories yet.</p>;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= cards.length) return;
    const c = [...cards];
    [c[i], c[j]] = [c[j], c[i]];
    setCards(c);
    setChecked(null);
  };
  const check = () => {
    const ok = cards.every((c, i) => i === 0 || cards[i - 1].at < c.at);
    setChecked(ok);
    if (ok) {
      setRounds((n) => n + 1);
      onXp(5);
      emitGameEvent("order");
    }
  };
  return (
    <div data-testid="story-order">
      <p className="text-center text-sm font-bold text-ink/55">Which comes first in the Bible? Move the stories into order, first at the top.</p>
      <ol className="mx-auto mt-4 grid max-w-md gap-2">
        {cards.map((c, i) => (
          <li key={c.story} className={cn("flex items-center gap-3 rounded-2xl p-3 ring-1", checked === null ? "bg-white ring-ink/10" : checked ? "bg-[#D7FFB8] ring-[#58CC02]" : "bg-[#FFDFE0] ring-[#FF4B4B]")}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink font-display font-extrabold text-white">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{c.story}</span>
              {checked !== null ? <span className="text-xs font-bold text-ink/55">{c.ref}</span> : null}
            </span>
            <span className="flex gap-1">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.story} up`} className="grid h-11 w-11 place-items-center rounded-xl bg-paper hover:bg-sky-soft disabled:opacity-30"><ArrowUp className="h-4 w-4" aria-hidden /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === cards.length - 1} aria-label={`Move ${c.story} down`} className="grid h-11 w-11 place-items-center rounded-xl bg-paper hover:bg-sky-soft disabled:opacity-30"><ArrowDown className="h-4 w-4" aria-hidden /></button>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap justify-center gap-2" role="status">
        {checked ? (
          <>
            <span className="self-center font-extrabold text-[#2B6A00]">Right order! +5 XP{rounds > 1 ? ` · ${rounds} in a row` : ""}</span>
            <button type="button" onClick={() => { setCards(shuffle(storyTrio(questions))); setChecked(null); }} className="btn btn-primary">Next stories</button>
          </>
        ) : (
          <>
            {checked === false ? <span className="self-center font-extrabold text-[#B91C1C]">Not quite — swap them and check again.</span> : null}
            <button type="button" onClick={check} className="btn btn-primary">Check order</button>
          </>
        )}
      </div>
    </div>
  );
}
