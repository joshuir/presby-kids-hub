"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, BatteryFull, BookOpen, CalendarCheck, CalendarDays, Check, Flame, Gamepad2, HandHeart, Headphones, Heart, Home, MapPin, MessageCircle, Newspaper, Palette, Pause, Play, Signal, Sparkles, Wifi, X } from "lucide-react";
import { Buddy } from "@/components/games/Mascot";
import { useMotionLevel } from "@/components/motion/MotionDirector";
import { useContent } from "@/lib/useContent";
import { useSettings } from "@/lib/site";
import { classLessons, fmtDate, fmtTime, upcoming } from "@/lib/format";
import { sized } from "@/lib/img";
import { cn } from "@/lib/cn";

const TABS = [
  { k: "home", label: "Home", Icon: Home },
  { k: "feed", label: "Feed", Icon: Newspaper },
  { k: "games", label: "Games", Icon: Gamepad2 },
  { k: "events", label: "Events", Icon: CalendarDays },
] as const;
type Tab = (typeof TABS)[number]["k"];
type HomeScreen = "list" | "lesson" | "activity" | "prayer";

/** A short demo quiz for the Games screen (simple Bible facts). */
const QUIZ = [
  { q: "Who built the ark?", a: ["Noah", "Moses", "David"], right: 0 },
  { q: "How many disciples did Jesus choose?", a: ["7", "12", "40"], right: 1 },
  { q: "What did David use against Goliath?", a: ["A sword", "A bow", "A sling and a stone"], right: 2 },
];

type Step = { tab: Tab; tap: string; say: string; when?: () => boolean };

/**
 * The app preview: a phone running a small working version of the family app.
 *  - Home: this Sunday's lesson (memory verse with a playable verse "audio"), activity and prayer screens.
 *  - Feed: a class post you can love (heart burst), and a comments sheet that explains moderation.
 *  - Games: a three-question quiz with XP, a streak and a cheering mascot.
 *  - Events: upcoming events, an event screen and "Add to calendar".
 * A guided tour (finger cursor + caption) runs by itself while the phone is on screen — no controls underneath
 * (Jacq, 18 Dec). Tapping inside the phone hands control to the visitor; the tour resumes after 8 quiet seconds.
 * Reduced motion: no autoplay (the phone stays still and tappable). Everything is a demo — nothing is saved.
 */
export function PhoneMockup({ compact, className, tone = "light" }: { compact?: boolean; className?: string; /** the background the phone sits on (sets the caption colours) */ tone?: "light" | "dark" }) {
  const s = useSettings();
  const level = useMotionLevel();
  const full = level === "full";
  const lessons = useContent("lessons") ?? [];
  const posts = useContent("posts") ?? [];
  const events = useContent("events") ?? [];
  const teachers = useContent("teachers") ?? [];
  const classes = useContent("classes") ?? [];

  // one design size everywhere (same layout, same screens, same tour on every device); only the scale changes
  const w = 290;
  const h = Math.round(w * 2.05);
  const maxW = compact ? 250 : w;
  const outer = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [inView, setInView] = useState(false);

  // app state
  const [tab, setTab] = useState<Tab>("home");
  const [home, setHome] = useState<HomeScreen>("list");
  const [playing, setPlaying] = useState(false);
  const [liked, setLiked] = useState(false);
  const [burst, setBurst] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [xp, setXp] = useState(120);
  const [streak, setStreak] = useState(3);
  const [eventId, setEventId] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [toast, setToast] = useState("");

  // tour state
  const [tour, setTour] = useState(true);
  // runs by itself on full motion; reduced motion keeps the phone still (the visitor can still tap around)
  const running = tour && full;
  const resume = useRef(0);
  const stepAt = useRef(0);
  const [say, setSay] = useState("");
  const [finger, setFinger] = useState<{ x: number; y: number; on: boolean; tap: number }>({ x: w / 2, y: h * 0.7, on: false, tap: 0 });

  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    // scale the whole phone down on narrow screens instead of letting it spill sideways
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, Math.min(maxW, e.contentRect.width) / w)));
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    ro.observe(el);
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [w, maxW]);

  // the verse "audio" plays for a few seconds
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setPlaying(false), 4200);
    return () => clearTimeout(t);
  }, [playing]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- content
  const current =
    lessons.find((l) => l.id === s.featuredLessonId) ??
    classes.map((c) => classLessons(lessons, c.id).current).filter(Boolean).sort((a, b) => (b!.lessonDate || "").localeCompare(a!.lessonDate || ""))[0];
  const currentClass = classes.find((c) => c.id === current?.classId)?.name;
  const post = [...posts].filter((p) => p.images?.length).sort((a, b) => b.date.localeCompare(a.date))[0] ?? posts[0];
  const author = teachers.find((t) => t.id === post?.authorId);
  const evs = upcoming(events).slice(0, 3);
  const ev = events.find((e) => e.id === eventId);
  const q = QUIZ[qi % QUIZ.length];
  const loves = Object.values(post?.reactions ?? {}).reduce((a, b) => a + (b as number), 0) + (liked ? 1 : 0);

  // ---- actions (shared by the visitor and the tour)
  const go = (t: Tab) => {
    setTab(t);
    setSheet(false);
    if (t !== "events") setEventId(null);
    if (t !== "home") setHome("list");
  };
  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.right) {
      setXp((x) => x + 10);
      setStreak((n) => n + 1);
    }
  };
  const nextQ = () => {
    setPicked(null);
    setQi((n) => n + 1);
  };
  const like = () => {
    setLiked((v) => !v);
    if (!liked) setBurst((n) => n + 1);
  };
  const addCal = (id: string) => {
    setAdded((a) => (a.includes(id) ? a : [...a, id]));
    setToast("Added to your calendar");
  };
  const act: Record<string, () => void> = {
    "tab-home": () => go("home"),
    "tab-feed": () => go("feed"),
    "tab-games": () => go("games"),
    "tab-events": () => go("events"),
    lesson: () => setHome("lesson"),
    verse: () => setPlaying(true),
    back: () => (tab === "events" ? setEventId(null) : setHome("list")),
    activity: () => setHome("activity"),
    like,
    comments: () => setSheet(true),
    "close-sheet": () => setSheet(false),
    right: () => answer(q.right),
    next: nextQ,
    "event-0": () => evs[0] && setEventId(evs[0].id),
    add: () => ev && addCal(ev.id),
  };

  // ---- the guided tour
  /** Move the finger onto a target: scroll it into the app's content area first, then measure it in the
   *  phone's own (unscaled) coordinates. The screen sits inside the 10px bezel, so the scale is the screen's
   *  drawn width over its layout width — never the phone's outer design width. */
  const point = (tap: string) => {
    const scr = screen.current;
    const all = scr ? [...scr.querySelectorAll<HTMLElement>(`[data-tap="${tap}"]`)] : [];
    const target = all[all.length - 1]; // the newest copy, if a screen is still leaving
    if (!scr || !target) return false;
    const pane = scr.querySelector<HTMLElement>("[data-pane]");
    if (pane && pane.contains(target)) {
      const pr = pane.getBoundingClientRect();
      const tr0 = target.getBoundingClientRect();
      const kk = pr.height / pane.offsetHeight || 1;
      if (tr0.bottom > pr.bottom - 8 * kk) pane.scrollTop += (tr0.bottom - pr.bottom) / kk + 16;
      else if (tr0.top < pr.top) pane.scrollTop -= (pr.top - tr0.top) / kk + 16;
    }
    const sr = scr.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const k = sr.width / scr.offsetWidth || 1;
    const x = (tr.left + tr.width / 2 - sr.left) / k;
    const y = (tr.top + tr.height / 2 - sr.top) / k;
    setFinger((f) => ({ ...f, on: true, x: Math.max(8, Math.min(scr.offsetWidth - 8, x)), y: Math.max(8, Math.min(scr.offsetHeight - 8, y)) }));
    return true;
  };
  const steps: Step[] = [
    { tab: "home", tap: "tab-home", say: "Home: this Sunday's lesson for your child's class" },
    { tab: "home", tap: "lesson", say: "Open the lesson", when: () => !!current },
    { tab: "home", tap: "verse", say: "Listen to the memory verse together", when: () => !!current },
    { tab: "home", tap: "back", say: "Back to Home", when: () => !!current },
    { tab: "home", tap: "activity", say: "Try the take-home activity", when: () => !!current?.activitySteps?.length },
    { tab: "home", tap: "back", say: "Back to Home", when: () => !!current?.activitySteps?.length },
    { tab: "feed", tap: "tab-feed", say: "Feed: photos and news from the classes" },
    { tab: "feed", tap: "like", say: "Love a post", when: () => !!post },
    // not on the blog (compact): the page has real comments, and a comments panel opening by itself next to them looked like a bug
    { tab: "feed", tap: "comments", say: "Comments are checked by an admin before they appear", when: () => !!post && !compact },
    { tab: "feed", tap: "close-sheet", say: "Close the comments", when: () => !!post && !compact },
    { tab: "games", tap: "tab-games", say: "Games: quick Bible quizzes" },
    { tab: "games", tap: "right", say: "Pick an answer to earn XP and keep the streak" },
    { tab: "games", tap: "next", say: "On to the next question" },
    { tab: "events", tap: "tab-events", say: "Events: what's coming up" },
    { tab: "events", tap: "event-0", say: "Open an event", when: () => evs.length > 0 },
    { tab: "events", tap: "add", say: "Add it to your calendar", when: () => evs.length > 0 },
    { tab: "events", tap: "back", say: "Back to the list", when: () => evs.length > 0 },
  ];
  const stepsRef = useRef(steps);
  const actRef = useRef(act);
  useEffect(() => {
    stepsRef.current = steps;
    actRef.current = act;
  });

  useEffect(() => {
    if (!running || !inView) return;
    let alive = true;
    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const run = async () => {
      const list = stepsRef.current;
      while (alive) {
        // carry on from where it was (scrolling the phone away and back pauses the tour, it doesn't restart it)
        const st = stepsRef.current[stepAt.current % list.length];
        stepAt.current++;
        if (st.when && !st.when()) continue;
        setSay(st.say);
        await wait(420); // let the last screen change settle
        if (!alive) return;
        if (!point(st.tap)) continue;
        await wait(full ? 750 : 200);
        if (!alive) return;
        // measure again just before the tap, in case the screen was still settling
        if (!point(st.tap)) continue;
        await wait(120);
        if (!alive) return;
        setFinger((f) => ({ ...f, tap: f.tap + 1 }));
        await wait(160);
        if (!alive) return;
        actRef.current[st.tap]?.();
        await wait(st.tap.startsWith("tab-") ? 1300 : 1700);
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [running, inView, full]);

  /** a visitor tapped inside the phone: they drive now, and the tour picks up again after 8 quiet seconds */
  const takeOver = () => {
    window.clearTimeout(resume.current);
    if (running) {
      setTour(false);
      setFinger((f) => ({ ...f, on: false }));
    }
    resume.current = window.setTimeout(() => {
      go("home");
      stepAt.current = 0;
      setTour(true);
    }, 8000);
  };
  useEffect(() => () => window.clearTimeout(resume.current), []);

  const fade = full ? { initial: { x: 36, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: -36, opacity: 0 }, transition: { duration: 0.28 } } : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } };
  const tile = (Icon: typeof Home, label: string, tone: string, tap?: string, onClick?: () => void) => (
    <button key={label} type="button" data-tap={tap} onClick={onClick} className={cn("grid justify-items-center gap-1 rounded-xl p-3 transition active:scale-95", tone)}>
      <Icon className="h-4 w-4" aria-hidden />
      <span className="text-ink">{label}</span>
    </button>
  );
  const BackBtn = (
    <button type="button" data-tap="back" onClick={() => (tab === "events" ? setEventId(null) : setHome("list"))} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold shadow-soft">
      <ArrowLeft className="h-3 w-3" aria-hidden /> Back
    </button>
  );

  const screenKey = `${tab}-${tab === "home" ? home : tab === "events" ? eventId ?? "list" : tab === "games" ? qi : "x"}`;

  return (
    <div data-no-drift className={cn("relative mx-auto w-full text-ink", className)} style={{ maxWidth: w }}>
      <div ref={outer} className="relative w-full" style={{ height: (h + 20) * scale }}>
        {/* absolutely placed, so the phone's fixed design width never widens the layout; it is scaled to fit instead */}
        <div className="absolute left-0 top-0" style={{ width: w, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: "top left" }}>
          <div className={cn("rounded-[3rem] bg-[#0b0d12] p-[10px] shadow-[0_40px_80px_-30px_rgba(11,21,48,.7),inset_0_0_0_2px_#2a2e38]", tone === "dark" && "ring-1 ring-white/15")}>
            <div
              ref={screen}
              role="group"
              aria-label="Preview of the family app — tap around, it works"
              onPointerDownCapture={(e) => e.isTrusted && takeOver()}
              onKeyDownCapture={takeOver}
              className="relative overflow-hidden rounded-[2.4rem] bg-cream"
              style={{ height: h }}
            >
              {/* status bar + dynamic island */}
              <div className="relative z-10 flex items-center justify-between px-6 pt-3 text-[11px] font-bold text-ink">
                <span>9:41</span>
                <span className="absolute left-1/2 top-2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" aria-hidden />
                <span className="flex items-center gap-1"><Signal className="h-3 w-3" aria-hidden /><Wifi className="h-3 w-3" aria-hidden /><BatteryFull className="h-3.5 w-3.5" aria-hidden /></span>
              </div>
              <div className="flex items-center justify-between px-4 pt-3 text-[13px] font-extrabold">
                <span className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/logo.png" alt="" width={22} height={25} /> {s.siteName}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-sun-soft px-2 py-0.5 text-[10px] text-[#9A6400]"><Flame className="h-3 w-3" aria-hidden /> {streak}</span>
              </div>

              <div data-pane className="pm-pane relative mt-2 h-[calc(100%-118px)] overflow-y-auto overflow-x-hidden px-3 pb-3">
                {/* popLayout: the old screen slides out while the new one slides in — no empty frame between them */}
                <AnimatePresence mode="popLayout" initial={false} onExitComplete={() => screen.current?.querySelector("[data-pane]")?.scrollTo(0, 0)}>
                  <motion.div key={screenKey} data-screen="live" {...fade} className="grid gap-2.5">
                    {/* ---------- HOME ---------- */}
                    {tab === "home" && home === "list" ? (
                      <>
                        {current ? (
                          <button type="button" data-tap="lesson" onClick={() => setHome("lesson")} className="rounded-2xl bg-blueBrand-600 p-3.5 text-left text-white transition active:scale-[.98]">
                            <div className="text-[9px] font-bold uppercase tracking-wider text-white/70">This Sunday{currentClass ? ` · ${currentClass}` : ""}</div>
                            <div className="mt-1 font-display text-[17px] font-bold leading-tight">{current.title}</div>
                            <div className="mt-2.5 rounded-xl bg-white/15 p-2 text-[11px] leading-snug">
                              <div className="font-bold text-white/70">Memory verse</div>“{current.memoryVerse}”
                            </div>
                            <div className="mt-2 text-[10px] font-bold text-white/80">Tap to open the lesson <ArrowRight className="inline h-3 w-3" aria-hidden /></div>
                          </button>
                        ) : (
                          <div className="rounded-2xl bg-white p-4 text-center text-[11px] font-bold text-ink/55 shadow-soft">This Sunday&apos;s lesson shows here.</div>
                        )}
                        <div className="grid grid-cols-2 gap-2 text-center text-[11px] font-bold">
                          {tile(Headphones, "Verse audio", "bg-sun-soft text-[#9A6400]", undefined, () => { setHome("lesson"); setPlaying(true); })}
                          {tile(BookOpen, "Story", "bg-sky-soft text-blueBrand-700", undefined, () => setHome("lesson"))}
                          {tile(Palette, "Activity", "bg-[#FFE8E1] text-[#C2410C]", "activity", () => setHome("activity"))}
                          {tile(HandHeart, "Prayer", "bg-blueBrand-50 text-blueBrand-700", undefined, () => setHome("prayer"))}
                        </div>
                        {evs[0] ? (
                          <button type="button" onClick={() => { go("events"); setEventId(evs[0].id); }} className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left shadow-soft">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFE8E1] text-[#C2410C]"><CalendarDays className="h-4 w-4" aria-hidden /></span>
                            <span className="min-w-0 text-[11px] leading-tight">
                              <span className="block text-[9px] font-bold uppercase tracking-wider text-ink/50">Coming up</span>
                              <span className="block truncate font-bold">{evs[0].title}</span>
                              <span className="text-ink/55">{fmtDate(evs[0].date, { weekday: "short", day: "numeric", month: "short" })}</span>
                            </span>
                          </button>
                        ) : null}
                      </>
                    ) : null}
                    {tab === "home" && home === "lesson" && current ? (
                      <>
                        <div>{BackBtn}</div>
                        <div className="rounded-2xl bg-white p-3 shadow-soft">
                          <div className="text-[9px] font-bold uppercase tracking-wider text-blueBrand-700">{current.bibleRef}</div>
                          <div className="font-display text-[16px] font-bold leading-tight">{current.title}</div>
                          <div className="mt-2 rounded-xl bg-sun-soft p-2.5 text-[11px] leading-snug">
                            <div className="font-bold text-[#9A6400]">Memory verse · {current.memoryRef}</div>
                            “{current.memoryVerse}”
                            <button type="button" data-tap="verse" onClick={() => setPlaying((p) => !p)} className="mt-2 flex w-full items-center gap-2 rounded-full bg-white px-2 py-1.5 text-[10px] font-bold">
                              <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-white">{playing ? <Pause className="h-3 w-3" aria-hidden /> : <Play className="h-3 w-3" aria-hidden />}</span>
                              <span className="flex h-5 flex-1 items-center gap-[2px]" aria-hidden>
                                {Array.from({ length: 22 }, (_, i) => (
                                  <span key={i} className={cn("w-[3px] rounded-full bg-[#9A6400]/60", playing && full && "pm-wave")} style={{ height: `${30 + ((i * 37) % 60)}%`, animationDelay: `${(i % 6) * 0.09}s` }} />
                                ))}
                              </span>
                              {playing ? "Playing" : "Listen"}
                            </button>
                          </div>
                          <p className="mt-2 line-clamp-4 text-[11px] leading-snug text-ink/75">{current.story?.split("\n")[0]}</p>
                        </div>
                        {current.discussion?.[0] || current.mainThrust ? (
                          <div className="rounded-2xl bg-sky-soft p-3 text-[11px] leading-snug text-blueBrand-800">
                            <div className="flex items-center gap-1.5 font-extrabold"><MessageCircle className="h-3.5 w-3.5" aria-hidden /> Talk about it at home</div>
                            <p className="mt-1">{current.discussion?.[0] || current.mainThrust}</p>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    {tab === "home" && (home === "activity" || home === "prayer") && current ? (
                      <>
                        <div>{BackBtn}</div>
                        <div className="rounded-2xl bg-white p-3 shadow-soft">
                          <div className="font-display text-[15px] font-bold">{home === "activity" ? current.activityTitle || "Activity" : "Let's pray"}</div>
                          {home === "activity" ? (
                            <ol className="mt-2 grid gap-1.5 text-[11px] leading-snug">
                              {(current.activitySteps ?? []).slice(0, 4).map((x, i) => (
                                <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: full ? 0.15 + i * 0.18 : 0 }} className="flex gap-2">
                                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#FFE8E1] text-[10px] font-extrabold text-[#C2410C]">{i + 1}</span>
                                  {x}
                                </motion.li>
                              ))}
                            </ol>
                          ) : (
                            <p className="mt-2 text-[11px] leading-snug text-ink/75">{current.prayer}</p>
                          )}
                        </div>
                        <div className="rounded-2xl bg-sun-soft p-3 text-[11px] leading-snug">
                          <div className="font-extrabold text-[#9A6400]">Memory verse · {current.memoryRef}</div>
                          “{current.memoryVerse}”
                        </div>
                      </>
                    ) : null}

                    {/* ---------- FEED ---------- */}
                    {tab === "feed" && !post ? <div className="rounded-2xl bg-white p-4 text-center text-[11px] font-bold text-ink/55 shadow-soft">Posts from the classes show here.</div> : null}
                    {tab === "feed" && post ? (
                      <div className="rounded-2xl bg-white p-3 shadow-soft">
                        <div className="flex items-center gap-2">
                          {author?.photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={sized(author.photo, 60, 60)} alt="" className="h-7 w-7 rounded-full object-cover" />
                          ) : null}
                          <div className="text-[11px] font-bold leading-tight">{author?.name ?? "Children's Ministry"}<div className="font-normal text-ink/50">{fmtDate(post.date, { day: "numeric", month: "short" })}</div></div>
                        </div>
                        <p className="mt-2 line-clamp-3 text-[11px] leading-snug text-ink/80">{post.body}</p>
                        {post.images?.[0] ? (
                          <div className="relative mt-2" onDoubleClick={() => !liked && like()}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={sized(post.images[0], 400, 300)} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />
                            <AnimatePresence>
                              {burst ? (
                                <motion.span key={burst} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: [0.4, 1.25, 1], opacity: [0, 1, 0] }} transition={{ duration: 0.9 }} className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
                                  <Heart className="h-16 w-16 fill-coral text-coral drop-shadow" />
                                </motion.span>
                              ) : null}
                            </AnimatePresence>
                          </div>
                        ) : null}
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold">
                          <button type="button" data-tap="like" onClick={like} aria-pressed={liked} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition active:scale-90", liked ? "bg-[#FFE8E1] text-coral" : "bg-paper")}>
                            <Heart className={cn("h-3.5 w-3.5", liked && "fill-coral")} aria-hidden /> {loves}
                          </button>
                          <button type="button" data-tap="comments" onClick={() => setSheet(true)} className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1">
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden /> Comment
                          </button>
                        </div>
                      </div>
                    ) : null}

                    {/* ---------- GAMES ---------- */}
                    {tab === "games" ? (
                      <div className="grid gap-2 rounded-2xl bg-blueBrand-600 p-3 text-white">
                        <div className="flex items-center gap-2">
                          <Buddy kind="lamb" color="#FFFDF7" mood={picked === null ? "think" : picked === q.right ? "cheer" : "sad"} size={64} look={false} />
                          <div className="min-w-0 flex-1">
                            <div className="text-[9px] font-bold uppercase tracking-wider text-white/70">Question {(qi % QUIZ.length) + 1} of {QUIZ.length}</div>
                            <div className="font-display text-[14px] font-bold leading-tight">{q.q}</div>
                          </div>
                        </div>
                        <div className="grid gap-1.5">
                          {q.a.map((a, i) => (
                            <button
                              key={a}
                              type="button"
                              data-tap={i === q.right ? "right" : undefined}
                              onClick={() => answer(i)}
                              className={cn(
                                "flex items-center justify-between rounded-xl px-3 py-2 text-left text-[12px] font-bold transition active:scale-[.98]",
                                picked === null ? "bg-white text-ink" : i === q.right ? "bg-sun text-ink" : i === picked ? "bg-white/30 text-white line-through" : "bg-white/60 text-ink/60",
                              )}
                            >
                              {a} {picked !== null && i === q.right ? <Check className="h-4 w-4" aria-hidden /> : null}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/25">
                            <motion.div className="h-full rounded-full bg-sun" animate={{ width: `${Math.min(100, ((xp % 180) / 180) * 100)}%` }} transition={{ duration: full ? 0.6 : 0 }} />
                          </div>
                          {xp} XP
                        </div>
                        {picked !== null ? (
                          <motion.button initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} type="button" data-tap="next" onClick={nextQ} className="rounded-xl bg-white py-2 text-[12px] font-extrabold text-blueBrand-700">
                            {picked === q.right ? "+10 XP · Next question" : "Next question"}
                          </motion.button>
                        ) : null}
                      </div>
                    ) : null}

                    {/* ---------- EVENTS ---------- */}
                    {tab === "events" && !eventId ? (
                      evs.length ? (
                        <div className="grid gap-2">
                          {evs.map((e, i) => (
                            <button key={e.id} type="button" data-tap={`event-${i}`} onClick={() => setEventId(e.id)} className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left shadow-soft transition active:scale-[.98]">
                              <span className="block h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2" style={{ ["--tw-ring-color" as string]: e.color || "#2563EB" }}>
                                {e.image ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={sized(e.logo || e.image, 100, 100)} alt="" className="h-full w-full object-cover" />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1 text-[11px] leading-tight">
                                <span className="block truncate font-bold">{e.title}</span>
                                <span className="text-ink/55">{fmtDate(e.date, { weekday: "short", day: "numeric", month: "short" })} · {fmtTime(e.startTime)}</span>
                              </span>
                              {added.includes(e.id) ? <CalendarCheck className="h-4 w-4 shrink-0 text-blueBrand-600" aria-label="In your calendar" /> : null}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white p-4 text-center text-[11px] font-bold text-ink/55 shadow-soft">No events coming up — check back soon.</div>
                      )
                    ) : null}
                    {tab === "events" && ev ? (
                      <>
                        <div>{BackBtn}</div>
                        <div className="overflow-hidden rounded-2xl bg-white shadow-soft">
                          {ev.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={sized(ev.image, 400, 220)} alt="" className="aspect-[16/9] w-full object-cover" />
                          ) : null}
                          <div className="p-3">
                            <div className="font-display text-[15px] font-bold leading-tight">{ev.title}</div>
                            <div className="mt-1.5 grid gap-1 text-[11px] text-ink/65">
                              <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" aria-hidden /> {fmtDate(ev.date, { weekday: "long", day: "numeric", month: "long" })} · {fmtTime(ev.startTime)}</span>
                              {ev.location ? <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" aria-hidden /> {ev.location}</span> : null}
                            </div>
                            <button type="button" data-tap="add" onClick={() => addCal(ev.id)} className={cn("mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold transition active:scale-[.98]", added.includes(ev.id) ? "bg-sky-soft text-blueBrand-700" : "bg-ink text-white")}>
                              {added.includes(ev.id) ? <><Check className="h-4 w-4" aria-hidden /> In your calendar</> : <><CalendarDays className="h-4 w-4" aria-hidden /> Add to calendar</>}
                            </button>
                          </div>
                        </div>
                      </>
                    ) : null}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* comments sheet */}
              <AnimatePresence>
                {sheet ? (
                  <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", duration: full ? 0.45 : 0.01, bounce: 0.15 }} className="absolute inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white p-4 shadow-[0_-12px_30px_-12px_rgba(11,21,48,.35)]">
                    <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-ink/15" aria-hidden />
                    <div className="flex items-center justify-between">
                      <div className="font-display text-[14px] font-bold">Comments</div>
                      <button type="button" data-tap="close-sheet" onClick={() => setSheet(false)} aria-label="Close comments" className="grid h-7 w-7 place-items-center rounded-full bg-paper"><X className="h-3.5 w-3.5" aria-hidden /></button>
                    </div>
                    <p className="mt-2 rounded-xl bg-sky-soft p-2.5 text-[11px] leading-snug text-blueBrand-800">A ministry admin reads every comment before it appears. Please don&apos;t share children&apos;s names or schools.</p>
                    <div className="mt-2 rounded-full bg-paper px-3 py-2 text-[11px] text-ink/45">Write something kind…</div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* toast */}
              <AnimatePresence>
                {toast ? (
                  <motion.div initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} className="absolute inset-x-6 top-10 z-30 flex items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2 text-[11px] font-bold text-white shadow-lg" role="status">
                    <Sparkles className="h-3.5 w-3.5 text-sun" aria-hidden /> {toast}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* tab bar */}
              <nav className="absolute inset-x-2 bottom-2 z-10 grid grid-cols-4 rounded-[1.6rem] bg-white/95 px-1 pb-3 pt-2 shadow-[0_-6px_20px_-10px_rgba(11,21,48,.25)] backdrop-blur" aria-label="App preview tabs">
                {TABS.map(({ k, label, Icon }) => (
                  <button key={k} type="button" data-tap={`tab-${k}`} onClick={() => go(k)} aria-pressed={tab === k} className={cn("flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition", tab === k ? "text-blueBrand-600" : "text-ink/45")}>
                    <span className={cn("grid h-7 w-12 place-items-center rounded-full transition", tab === k && "bg-sky-soft")}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    {label}
                  </button>
                ))}
                <span className="absolute bottom-1 left-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-ink/80" aria-hidden />
              </nav>

              {/* the tour's finger */}
              <motion.div
                aria-hidden
                className="pointer-events-none absolute left-0 top-0 z-40"
                initial={false}
                animate={{ x: finger.x - 11, y: finger.y - 3, opacity: running && finger.on ? 1 : 0 }}
                transition={{ type: full ? "spring" : "tween", stiffness: 260, damping: 28, duration: full ? undefined : 0 }}
              >
                <span key={finger.tap} className={cn("absolute -left-[11px] -top-[19px] h-11 w-11 rounded-full bg-blueBrand-500/30", finger.tap ? "pm-tap" : "opacity-0")} />
                <svg width="30" height="34" viewBox="0 0 30 34" className="relative drop-shadow-md">
                  <path d="M11 2.5c1.7 0 3 1.3 3 3V15l1.2-.8c1.5-1 3.5-.6 4.4.9l.4.7 1-.4c1.5-.6 3.2.1 3.9 1.6l.3.6.6-.1c1.7-.3 3.2 1 3.2 2.7v4.3c0 4.7-3.8 8.5-8.5 8.5h-2.6c-2.6 0-5-1.2-6.6-3.2L5 23.6c-1-1.3-.8-3.1.5-4.1 1.2-.9 2.9-.8 3.9.3l-1.4-1.5V5.5c0-1.7 1.3-3 3-3Z" fill="#fff" stroke="#0B1530" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* the tour's caption: what the finger is doing right now */}
      <p className={cn("mx-auto mt-4 min-h-[2.75rem] max-w-[17rem] text-center text-sm font-bold leading-snug", tone === "dark" ? "text-white/80" : "text-ink/70")} aria-live="off">
        {running && say ? say : ""}
      </p>
    </div>
  );
}
