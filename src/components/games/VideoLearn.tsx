"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Clock, Film, PlayCircle, RotateCcw, Sparkles, Star, X } from "lucide-react";
import { useContent } from "@/lib/useContent";
import type { QuestionDoc, VideoDoc } from "@/lib/cms/types";
import { VideoEmbed, youTubeId } from "@/components/ui/VideoEmbed";
import { cn } from "@/lib/cn";
import { Mascot, type Mood, type Outfit } from "./Mascot";

/* ------------------------------------------------------------------ progress (this device only) */

const PROGRESS_KEY = "cm_videos_v1";
const PLAYER_KEY = "cm_player_v1";
const ROUND = 5;
const XP_PER_RIGHT = 10;
const LEVELS = ["easy", "medium", "hard", "expert"] as const;
const START: Record<string, number> = { littles: 0, explorers: 1, champions: 2 };
const AGE_LABEL: Record<string, string> = { littles: "Ages 3–6", explorers: "Ages 7–9", champions: "Ages 10–13", all: "All ages" };

type Progress = Record<string, { best: number; total: number; attempts: number; right: string[]; last: string }>;

function readProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}") as Progress;
  } catch {
    return {};
  }
}
function writeProgress(p: Progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked: progress just isn't kept */
  }
}
type Me = { crew?: string; emoji: string; color: string; accent?: string; outfit?: Outfit; accessory?: string; name?: string; ageGroup?: string };
function readMe(): Me | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) ?? "null");
    if (p?.mascotEmoji) return { crew: p.crew, emoji: p.mascotEmoji, color: p.mascotColor, accent: p.mascotAccent || undefined, outfit: p.outfit, accessory: p.accessory, name: p.name, ageGroup: p.ageGroup };
  } catch {}
  return null;
}
/** Adds XP to the child's game profile on this device (if they have one), so videos count towards the games. */
function addXp(n: number) {
  if (n <= 0) return;
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) ?? "null");
    if (!p) return;
    p.xp = (p.xp ?? 0) + n;
    localStorage.setItem(PLAYER_KEY, JSON.stringify(p));
  } catch {}
}

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/* ------------------------------------------------------------------ page */

export function VideoLearn() {
  const videos = useContent("videos");
  const questions = useContent("questions");
  const [sel, setSel] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress>({});
  const [me, setMe] = useState<Me | null>(null);

  // the chosen video lives in the address (?v=…) so it can be shared and the back button works
  useEffect(() => {
    const read = () => setSel(new URLSearchParams(location.search).get("v"));
    read();
    setProgress(readProgress());
    setMe(readMe());
    addEventListener("popstate", read);
    return () => removeEventListener("popstate", read);
  }, []);

  const open = (id: string | null) => {
    const url = new URL(location.href);
    if (id) url.searchParams.set("v", id);
    else url.searchParams.delete("v");
    history.pushState(null, "", url);
    setSel(id);
    document.getElementById("watch")?.scrollIntoView({ block: "start" });
  };

  const byVideo = useMemo(() => {
    const m: Record<string, QuestionDoc[]> = {};
    for (const q of questions ?? []) if (q.videoId) (m[q.videoId] ??= []).push(q);
    return m;
  }, [questions]);

  const video = videos?.find((v) => v.id === sel) ?? null;

  if (videos === null) {
    return <div className="load-late min-h-[40vh] py-16 text-center text-ink/55">Loading videos…</div>;
  }

  if (video) {
    return (
      <VideoDetail
        key={video.id}
        video={video}
        pool={byVideo[video.id] ?? []}
        progress={progress[video.id]}
        me={me}
        onBack={() => open(null)}
        onDone={(score, total, newlyRight) => {
          const all = readProgress();
          const cur = all[video.id] ?? { best: 0, total, attempts: 0, right: [], last: "" };
          const fresh = newlyRight.filter((id) => !cur.right.includes(id));
          all[video.id] = { best: Math.max(cur.best, score), total, attempts: cur.attempts + 1, right: [...cur.right, ...fresh], last: new Date().toISOString() };
          writeProgress(all);
          setProgress(all);
          addXp(fresh.length * XP_PER_RIGHT);
          return fresh.length * XP_PER_RIGHT;
        }}
      />
    );
  }

  if (!videos.length) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <Film className="mx-auto text-blueBrand-600" size={36} aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-extrabold">Videos are on their way</h2>
        <p className="mt-2 text-ink/60">Our teachers are choosing Bible videos for you. Come back soon — each one will have its own quiz.</p>
      </div>
    );
  }

  const watched = videos.filter((v) => progress[v.id]).length;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl font-extrabold">Pick a video</h2>
          <p className="mt-1 text-ink/60">Watch it, then answer questions about what you saw. Every right answer earns XP for your Bible Games mascot.</p>
        </div>
        <p className="rounded-full bg-paper px-4 py-2 text-sm font-bold tabular-nums">{watched} of {videos.length} done</p>
      </div>
      <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => {
          const pr = progress[v.id];
          const n = (byVideo[v.id] ?? []).length;
          const yt = youTubeId(v.url || "");
          const thumb = v.poster || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : "");
          return (
            <li key={v.id}>
              <button type="button" onClick={() => open(v.id)} className="card group flex h-full w-full flex-col overflow-hidden text-left transition hover:-translate-y-0.5">
                <span className="relative block aspect-video w-full overflow-hidden bg-ink/90">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-white/60"><Film size={40} aria-hidden="true" /></span>
                  )}
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-white/95 text-blueBrand-700 shadow-lg"><PlayCircle size={30} aria-hidden="true" /></span>
                  </span>
                  {pr ? (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-ink"><Star size={13} className="fill-sun text-sun" aria-hidden="true" /> {pr.best}/{pr.total}</span>
                  ) : null}
                </span>
                <span className="flex flex-1 flex-col p-4">
                  <span className="font-display text-lg font-extrabold leading-tight">{v.title}</span>
                  {v.ref || v.story ? <span className="mt-1 text-sm text-ink/55">{[v.story, v.ref].filter(Boolean).join(" · ")}</span> : null}
                  <span className="mt-auto flex flex-wrap gap-1.5 pt-3 text-xs font-bold">
                    {v.minutes ? <span className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1"><Clock size={12} aria-hidden="true" /> {v.minutes} min</span> : null}
                    <span className="rounded-full bg-paper px-2.5 py-1">{AGE_LABEL[v.ageGroup ?? "all"] ?? "All ages"}</span>
                    <span className="rounded-full bg-paper px-2.5 py-1">{n ? `${n} question${n === 1 ? "" : "s"}` : "Quiz coming soon"}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ one video + its quiz */

function VideoDetail({
  video,
  pool,
  progress,
  me,
  onBack,
  onDone,
}: {
  video: VideoDoc;
  pool: QuestionDoc[];
  progress?: Progress[string];
  me: Me | null;
  onBack: () => void;
  onDone: (score: number, total: number, rightIds: string[]) => number;
}) {
  const [stage, setStage] = useState<"watch" | "quiz" | "done">("watch");
  return (
    <div className="mx-auto max-w-4xl">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-paper px-4 text-sm font-bold hover:bg-sky-soft">
        <ArrowLeft size={16} aria-hidden="true" /> All videos
      </button>
      <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{video.title}</h2>
      {video.ref || video.story ? <p className="mt-1 font-bold text-ink/55">{[video.story, video.ref].filter(Boolean).join(" · ")}</p> : null}
      <div className="mt-5" data-no-drift>
        <VideoEmbed url={video.url} title={video.title} />
      </div>
      {video.description ? <p className="mt-4 whitespace-pre-line text-lg leading-relaxed text-ink/75">{video.description}</p> : null}

      <div className="mt-8">
        {!pool.length ? (
          <div className="card p-6 text-center">
            <Sparkles className="mx-auto text-sun" aria-hidden="true" />
            <p className="mt-2 font-display text-xl font-extrabold">Questions coming soon</p>
            <p className="mt-1 text-ink/60">A teacher is writing the quiz for this video.</p>
          </div>
        ) : stage === "watch" ? (
          <div className="card flex flex-wrap items-center gap-4 p-6">
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-extrabold">Watched it?</p>
              <p className="text-ink/60">Answer {Math.min(ROUND, pool.length)} questions about this video.{progress ? ` Your best so far: ${progress.best} of ${progress.total}.` : ""}</p>
            </div>
            <button type="button" onClick={() => setStage("quiz")} className="btn btn-primary">Start the quiz</button>
          </div>
        ) : (
          <VideoQuiz key={stage === "quiz" ? "q" : "d"} pool={pool} me={me} onFinish={onDone} onAgain={() => setStage("quiz")} />
        )}
      </div>
    </div>
  );
}

function VideoQuiz({ pool, me, onFinish, onAgain }: { pool: QuestionDoc[]; me: Me | null; onFinish: (score: number, total: number, rightIds: string[]) => number; onAgain: () => void }) {
  const total = Math.min(ROUND, pool.length);
  const [round, setRound] = useState(0);
  const [level, setLevel] = useState(() => START[me?.ageGroup ?? ""] ?? 1);
  const [asked, setAsked] = useState<string[]>([]);
  const [rightIds, setRightIds] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<{ score: number; xp: number } | null>(null);
  // adaptive: the next question is the closest one to the child's current level that hasn't been asked.
  // It is chosen only when moving on, so the question on screen never changes under the child.
  const choose = (done: string[], lv: number) => {
    const left = pool.filter((q) => !done.includes(q.id));
    if (!left.length) return null;
    const dist = (q: QuestionDoc) => Math.abs(LEVELS.indexOf(q.difficulty) - lv);
    const best = Math.min(...left.map(dist));
    const near = left.filter((q) => dist(q) === best);
    return near[Math.floor(Math.random() * near.length)].id;
  };
  const [currentId, setCurrentId] = useState<string | null>(() => choose([], START[me?.ageGroup ?? ""] ?? 1));
  const current = pool.find((q) => q.id === currentId) ?? null;
  const options = useMemo(() => (current ? shuffle(current.options) : []), [current]);

  const answer = (o: string) => {
    if (!current || picked) return;
    setPicked(o);
    const ok = o === current.answer;
    if (ok) setRightIds((r) => [...r, current.id]);
    setLevel((l) => Math.max(0, Math.min(3, l + (ok ? 1 : -1))));
  };
  const next = () => {
    if (!current) return;
    const nextAsked = [...asked, current.id];
    setAsked(nextAsked);
    setPicked(null);
    if (round + 1 >= total) {
      const xp = onFinish(rightIds.length, total, rightIds);
      setResult({ score: rightIds.length, xp });
    } else {
      setRound((r) => r + 1);
      setCurrentId(choose(nextAsked, level));
    }
  };
  const again = () => {
    setRound(0);
    setAsked([]);
    setRightIds([]);
    setPicked(null);
    setResult(null);
    const lv = START[me?.ageGroup ?? ""] ?? 1;
    setLevel(lv);
    setCurrentId(choose([], lv));
    onAgain();
  };

  const mascot = (mood: Mood, say: string) => (
    <Mascot crew={me ? me.crew : "lion"} emoji={me?.emoji ?? "🦁"} color={me?.color ?? "#F59E0B"} accent={me?.accent} outfit={me?.outfit} accessory={me?.accessory} mood={mood} size={96} interactive say={say} bubbleClassName="max-w-[220px] sm:max-w-[320px]" />
  );

  if (result) {
    const stars = result.score === total ? 3 : result.score >= Math.ceil(total * 0.6) ? 2 : result.score > 0 ? 1 : 0;
    return (
      <div className="card p-6 text-center sm:p-8" role="status">
        <div className="flex justify-center">{mascot(stars >= 2 ? "cheer" : "sad", stars >= 2 ? `Brilliant${me?.name ? `, ${me.name.split(" ")[0]}` : ""}!` : "Let's watch it again together!")}</div>
        <p className="mt-4 font-display text-4xl font-extrabold tabular-nums">{result.score} / {total}</p>
        <p className="mt-1 flex justify-center gap-1" aria-label={`${stars} of 3 stars`}>
          {[0, 1, 2].map((i) => <Star key={i} size={28} className={i < stars ? "fill-sun text-sun" : "text-ink/15"} aria-hidden="true" />)}
        </p>
        <p className="mt-2 text-ink/60">{result.xp ? `+${result.xp} XP for your mascot` : "Answers you'd already got right don't earn XP twice."}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={again} className="btn btn-primary"><RotateCcw size={16} aria-hidden="true" /> Try again</button>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="btn btn-ghost">Watch again</button>
        </div>
      </div>
    );
  }
  if (!current) return null;
  const ok = picked !== null && picked === current.answer;
  return (
    <div className="card p-5 sm:p-7">
      <div className="flex items-center justify-between gap-3 text-sm font-bold text-ink/55">
        <span>Question {round + 1} of {total}</span>
        <span className="tabular-nums">{rightIds.length} right</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper" aria-hidden="true">
        <div className="h-full rounded-full bg-blueBrand-600 transition-[width] duration-300" style={{ width: `${((round + (picked ? 1 : 0)) / total) * 100}%` }} />
      </div>
      <div className="mt-5">{mascot(picked === null ? "think" : ok ? "happy" : "sad", picked === null ? current.question : ok ? "Yes! That's right." : "Not quite — have a look.")}</div>
      <h3 className="sr-only">{current.question}</h3>
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const isRight = picked !== null && o === current.answer;
          const isWrongPick = picked === o && o !== current.answer;
          return (
            <li key={o}>
              <button
                type="button"
                onClick={() => answer(o)}
                disabled={picked !== null}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold transition",
                  isRight ? "border-blueBrand-600 bg-blueBrand-50" : isWrongPick ? "border-[#FF7A59] bg-[#FFF1EC]" : "border-ink/10 bg-white hover:border-blueBrand-500",
                  picked !== null && !isRight && !isWrongPick && "opacity-60",
                )}
              >
                <span className="min-w-0 flex-1">{o}</span>
                {isRight ? <Check className="shrink-0 text-blueBrand-700" aria-label="Right answer" /> : isWrongPick ? <X className="shrink-0 text-[#C2410C]" aria-label="Your answer" /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {picked !== null ? (
        <div className="mt-4 rounded-2xl bg-paper p-4" aria-live="polite">
          <p className="font-bold">{ok ? "Well done!" : `The answer is “${current.answer}”.`}</p>
          {current.explain ? <p className="mt-1 text-ink/70">{current.explain}</p> : null}
          <button type="button" onClick={next} className="btn btn-primary mt-3">{round + 1 >= total ? "See my score" : "Next question"}</button>
        </div>
      ) : null}
    </div>
  );
}
