"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useTransform, type Variants } from "framer-motion";
import { ArrowLeft, ArrowRight, BatteryFull, BookOpen, CalendarCheck, CalendarDays, Check, Gamepad2, GraduationCap, Heart, Home, Images, Info, Lock, MapPin, Menu, MessageCircle, Newspaper, Pause, Play, Search, Signal, SmilePlus, Sparkles, Star, Wifi, X } from "lucide-react";
import { Buddy } from "@/components/games/Mascot";
import { useMotionLevel } from "@/components/motion/MotionDirector";
import { useContent } from "@/lib/useContent";
import { useSettings } from "@/lib/site";
import { classLessons, fmtDate, fmtTime, upcoming } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";
import { sized } from "@/lib/img";
import { cn } from "@/lib/cn";
import { useGuide, type Chapter } from "./phone/useGuide";

type Via = "push" | "pop" | "swap";
type Page = "home" | "classes" | "lesson" | "games" | "blog" | "events" | "event";
const PATH: Record<Page, string> = { home: "", classes: "/classes", lesson: "/classes", games: "/games", blog: "/blog", events: "/events", event: "/events" };
const MENU: { k: string; label: string; Icon: typeof Home; to?: Page }[] = [
  { k: "home", label: "Home", Icon: Home, to: "home" },
  { k: "about", label: "About", Icon: Info },
  { k: "classes", label: "Classes", Icon: GraduationCap, to: "classes" },
  { k: "events", label: "Events", Icon: CalendarDays, to: "events" },
  { k: "blog", label: "Blog", Icon: Newspaper, to: "blog" },
  { k: "gallery", label: "Gallery", Icon: Images },
  { k: "games", label: "Kids Zone", Icon: Gamepad2, to: "games" },
];

const QUIZ = [
  { q: "Who built the ark?", a: ["Moses", "Noah", "David"], right: 1 },
  { q: "How many disciples did Jesus choose?", a: ["7", "12", "40"], right: 1 },
  { q: "What did David use against Goliath?", a: ["A sword", "A bow", "A sling and a stone"], right: 2 },
];
const CLASS_PICS = ["bunny", "lamb", "bear", "fox", "owl", "giraffe"];
/** what the emoji search shows as each letter of "pray" goes in */
const FOUND: Record<string, string[]> = { "": ["❤️", "🙌", "😊", "🎉", "👏", "🌟"], p: ["🎉", "🥳", "🙏", "🐼", "🎨", "🍍"], pr: ["🙏", "🎁", "🙌", "👸", "🤴"], pra: ["🙏", "🙌", "🤲"], pray: ["🙏", "🤲"] };
/** shown only while the real lessons are still on their way */
const LESSON = { title: "Noah builds an ark", bibleRef: "Genesis 6:9–22", memoryVerse: "Thus did Noah; according to all that God commanded him, so did he.", memoryRef: "Genesis 6:22 (KJV)", activityTitle: "Make a paper ark", activitySteps: ["Fold a sheet of paper into a boat", "Draw two of every animal", "Tell someone at home the story"] };

/**
 * A guided tour of the website, on a phone. A hand opens the menu, finds a class, plays the memory verse, answers a Bible
 * question, reacts to a post with the emoji search and saves an event, while the page under it responds the way the
 * real site does. Five short chapters: Find your way, Learn, Play, Join in, Plan ahead (see useGuide for the hand).
 *
 * No controls underneath (Jacq, 18 Dec): it runs by itself while on screen. Tapping inside the phone hands it over to
 * the visitor and the tour comes back after 8 quiet seconds. Reduced motion: no autoplay. Nothing is saved or sent.
 */
export function PhoneMockup({ compact, className, tone = "light" }: { compact?: boolean; className?: string; /** the background the phone sits on (sets the caption colours) */ tone?: "light" | "dark" }) {
  const s = useSettings();
  const full = useMotionLevel() === "full";
  const lessons = useContent("lessons");
  const posts = useContent("posts");
  const events = useContent("events");
  const teachers = useContent("teachers");
  const classes = useContent("classes");

  // one design size everywhere (same pages, same tour on every device); only the scale changes
  const w = 290;
  const h = Math.round(w * 2.05);
  const maxW = compact ? 250 : w;
  const outer = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [inView, setInView] = useState(false);

  // the little website's own state
  const [page, setPage] = useState<Page>("home");
  // the menu, and how the next page arrives: pushed in from the right, popped back, or already waiting under the menu.
  // Kept together, because a page chosen while the menu is open must know that at the moment of the press
  const [{ menu, via }, setNav] = useState<{ menu: boolean; via: Via }>({ menu: false, via: "push" });
  const setMenu = (v: boolean) => setNav((n) => ({ ...n, menu: v }));
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState<number[]>([]);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [xp, setXp] = useState(120);
  const [picker, setPicker] = useState(false);
  const [word, setWord] = useState("");
  const [mine, setMine] = useState<string[]>([]);
  const [pop, setPop] = useState<{ e: string; n: number } | null>(null);
  const [added, setAdded] = useState(false);
  const [toast, setToast] = useState("");
  const [tour, setTour] = useState(true);
  const resume = useRef(0);

  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    // scale the whole phone down on narrow screens instead of letting it spill sideways
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, Math.min(maxW, e.contentRect.width) / w)));
    // starts once a good part of the phone is showing and stops only when all of it has gone, so scrolling around
    // the edge never stops and restarts the story in front of the visitor
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.35) setInView(true);
      else if (!e.isIntersecting) setInView(false);
    }, { threshold: [0, 0.35, 0.6] });
    ro.observe(el);
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [w, maxW]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- real content from the site
  const lessonDoc = useMemo(() => {
    const ls = lessons ?? [], cs = classes ?? [];
    return ls.find((l) => l.id === s.featuredLessonId) ?? cs.map((c) => classLessons(ls, c.id).current).filter(Boolean).sort((a, b) => (b!.lessonDate || "").localeCompare(a!.lessonDate || ""))[0];
  }, [lessons, classes, s.featuredLessonId]);
  const lesson = lessonDoc?.memoryVerse ? lessonDoc : LESSON;
  const steps = (lesson.activitySteps?.length ? lesson.activitySteps : LESSON.activitySteps).slice(0, 3);
  const all = classes ?? [];
  const own = all.find((c) => c.id === lessonDoc?.classId) ?? all[0];
  // the lesson's class first in reach, then its neighbours
  const shown = own ? [...all.filter((c) => c.id !== own.id).slice(0, 1), own, ...all.filter((c) => c.id !== own.id).slice(1, 5)] : [];
  const post = [...(posts ?? [])].filter((p) => p.images?.length).sort((a, b) => b.date.localeCompare(a.date))[0] ?? posts?.[0];
  const author = teachers?.find((t) => t.id === post?.authorId);
  const evs = upcoming(events ?? []).slice(0, 3);
  const ev = evs[0];
  const q = QUIZ[qi % QUIZ.length];
  const words = lesson.memoryVerse.split(/\s+/);
  // the same words and service time as the real homepage
  const low = (s.heroWords ?? []).map((x) => x.toLowerCase());
  const headline = `${s.heroTitle.charAt(0)}${s.heroTitle.slice(1).toLowerCase()} ${low.length > 1 ? `${low.slice(0, -1).join(", ")} & ${low[low.length - 1]}` : low.join("")} God’s Word`;
  const when = (s.heroBadge ?? "").split("·").slice(0, 2).map((x) => x.trim()).filter(Boolean).join(", ") || "Every Sunday";

  // ---- what each control does (the hand and the visitor use exactly the same ones)
  const open = (p: Page, isBack = false) => {
    // chosen from the menu: the page is put in place under it, and the menu lifts away to show it
    setNav((n) => ({ menu: false, via: n.menu ? "swap" : isBack ? "pop" : "push" }));
    setPage(p);
    setPicker(false);
    setPlaying(false);
  };
  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.right) setXp((v) => v + 10);
  };
  const react = (e: string) => {
    setMine((m) => (m.includes(e) ? m.filter((v) => v !== e) : [...m, e]));
    setPop((v) => ({ e, n: (v?.n ?? 0) + 1 }));
    setPicker(false);
    setWord("");
  };
  const tick = (i: number) => setDone((d) => (d.includes(i) ? d.filter((v) => v !== i) : [...d, i]));
  const save = () => {
    setAdded(true);
    setToast("Saved to your calendar");
  };
  const clean = (p: Page) => {
    open(p, true);
    setPicked(null);
    setDone([]);
    setWord("");
    setToast("");
  };

  const chapters: Chapter[] = [
    {
      key: "find", title: "Find your way",
      start: () => { clean("home"); setMine([]); setAdded(false); },
      play: async (g) => {
        g.say("Start at home: this Sunday’s lesson and what’s coming up");
        await g.wait(900);
        await g.swipe(230);
        await g.wait(700);
        await g.swipe(-400);
        g.say("Open the menu to go anywhere on the website");
        await g.tap("menu", () => setMenu(true));
        await g.wait(650);
        await g.go("m-about");
        await g.tap("m-classes", () => open("classes"));
        await g.wait(300);
      },
    },
    {
      key: "learn", title: "Learn",
      start: () => { if (page !== "classes") clean("classes"); },
      play: async (g) => {
        g.say(own ? `Pick your child’s class${own.name ? `, like ${own.name}` : ""}` : "Open this week’s lesson");
        await g.tap("class", () => open("lesson"));
        await g.wait(800);
        g.say("Listen to the memory verse and read along");
        await g.tap("verse", () => setPlaying(true));
        await g.wait(Math.min(5200, words.length * 260 + 700));
        g.say("Tick off the activity together at home");
        await g.tap("step-0", () => tick(0));
        await g.wait(250);
        await g.tap("step-1", () => tick(1));
        await g.wait(900);
      },
    },
    {
      key: "play", title: "Play",
      start: () => { setMenu(false); setPicked(null); },
      play: async (g) => {
        g.say("The Kids Zone turns Bible stories into games");
        await g.tap("menu", () => setMenu(true));
        await g.wait(450);
        await g.tap("m-games", () => open("games"));
        await g.wait(1000);
        // a moment of thinking first
        await g.go(`a-${q.right === 0 ? 1 : 0}`);
        await g.wait(280);
        g.say("Tap the right answer and your mascot celebrates");
        await g.tap(`a-${q.right}`, () => { setPicked(q.right); setXp((v) => v + 10); });
        await g.wait(2100);
        await g.tap("next", () => { setPicked(null); setQi((n) => n + 1); });
        await g.wait(900);
      },
    },
    {
      key: "join", title: "Join in", when: () => !!post,
      start: () => { setMenu(false); setPicker(false); setWord(""); setMine([]); },
      play: async (g) => {
        g.say("The blog shares photos and news from the classes");
        await g.tap("menu", () => setMenu(true));
        await g.wait(450);
        await g.tap("m-blog", () => open("blog"));
        await g.wait(900);
        g.say("React to a post: type a word to find the right emoji");
        await g.tap("react", () => setPicker(true));
        await g.wait(500);
        await g.tap("search");
        await g.type("pray", setWord);
        await g.wait(450);
        await g.tap("found-0", () => react("🙏"));
        await g.wait(1700);
      },
    },
    {
      key: "plan", title: "Plan ahead", when: () => !!ev,
      start: () => { setMenu(false); },
      play: async (g) => {
        g.say("See what’s on for families");
        await g.tap("menu", () => setMenu(true));
        await g.wait(450);
        await g.tap("m-events", () => open("events"));
        await g.wait(800);
        g.say("Open an event for the details");
        await g.tap("event-0", () => open("event"));
        await g.wait(900);
        g.say("Save it to your calendar in one tap");
        await g.tap("add", save);
        await g.wait(2100);
        g.say("That’s it. Tap the logo any time to come home");
        await g.tap("logo", () => open("home", true));
        await g.wait(1000);
      },
    },
  ];
  // runs by itself on full motion; reduced motion keeps the phone still (visitors can still tap around)
  const hand = useGuide({ screen, chapters, running: tour && full && inView, size: { w: w - 20, h } });
  const shape = useTransform(hand.press, [0.82, 1], [0.9, 1]);

  /** a visitor tapped inside the phone: they drive now, and the tour picks up again after 8 quiet seconds */
  const takeOver = () => {
    window.clearTimeout(resume.current);
    setTour(false);
    hand.setShow(false);
    resume.current = window.setTimeout(() => {
      hand.restart();
      setTour(true);
    }, 8000);
  };
  useEffect(() => () => window.clearTimeout(resume.current), []);

  // out of sight: put the current chapter back to its first frame, so it never rewinds while someone is watching
  const rewind = useRef(() => {});
  useEffect(() => {
    rewind.current = () => chapters[hand.chapter]?.start();
  });
  useEffect(() => {
    if (!inView) rewind.current();
  }, [inView]);

  // every picture of the story is fetched before it is needed, so no page arrives with an empty frame
  const pics = [...(inView ? ["lamb-wave", "lion-happy", ...CLASS_PICS.map((k) => `${k}-idle`), "lamb-think", "lamb-cheer", "lamb-sad"].map((x) => `/mascots/${x}.webp`) : []), ...(inView && post?.images?.[0] ? [sized(post.images[0], 400, 300)] : []), ...(inView && author?.photo ? [sized(author.photo, 60, 60)] : []), ...(inView && ev?.image ? [sized(ev.image, 400, 220)] : [])].join("|");
  useEffect(() => {
    if (pics) pics.split("|").forEach((src) => { new Image().src = src; });
  }, [pics]);

  return (
    <div data-no-drift className={cn("relative mx-auto w-full text-ink", className)} style={{ maxWidth: w }}>
      <div ref={outer} className="relative w-full" style={{ height: (h + 20) * scale }}>
        {/* absolutely placed, so the phone's fixed design width never widens the layout; it is scaled to fit instead */}
        <div className="absolute left-0 top-0" style={{ width: w, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: "top left" }}>
          <div className={cn("rounded-[3rem] bg-[#0b0d12] p-[10px] shadow-[0_40px_80px_-30px_rgba(11,21,48,.7),inset_0_0_0_2px_#2a2e38]", tone === "dark" && "ring-1 ring-white/15")}>
            <div
              ref={screen}
              role="group"
              aria-label="Preview of the website on a phone. Tap around, it works"
              onPointerDownCapture={(e) => e.isTrusted && takeOver()}
              onKeyDownCapture={takeOver}
              className="pm-ui safe-clip relative overflow-hidden rounded-[2.4rem] bg-cream"
              style={{ height: h }}
            >
              {/* status bar */}
              <div className="relative z-30 flex items-center justify-between bg-cream px-6 pt-3 text-[11px] font-bold">
                <span>9:41</span>
                <span className="absolute left-1/2 top-2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" aria-hidden />
                <span className="flex items-center gap-1"><Signal className="h-3 w-3" aria-hidden /><Wifi className="h-3 w-3" aria-hidden /><BatteryFull className="h-3.5 w-3.5" aria-hidden /></span>
              </div>
              {/* the site's header */}
              <div className="relative z-30 flex items-center justify-between bg-cream px-3.5 pb-1.5 pt-2.5 text-[13px] font-extrabold">
                <button type="button" data-tap="logo" onClick={() => open("home", true)} className="-ml-1 flex items-center gap-2 rounded-xl px-1 py-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/logo.png" alt="" width={22} height={25} /> {s.siteName}
                </button>
                <button type="button" data-tap="menu" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label={menu ? "Close the menu" : "Open the menu"} className={cn("grid h-9 w-9 place-items-center rounded-xl", menu ? "bg-blueBrand-600 text-white" : "bg-white shadow-soft")}>
                  {menu ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
                </button>
              </div>

              {/* every page is its own opaque sheet with its own scroll position. The old and the new one overlap like two
                  cards, never see-through, and a page can't jump because the one before it was scrolled */}
              <div className="pm-stage relative h-[calc(100%-121px)] overflow-hidden">
                <AnimatePresence initial={false} custom={full ? via : "swap"}>
                  <Sheet key={page} via={full ? via : "swap"}>
                    {/* ---------- HOME ---------- */}
                    {page === "home" ? (
                      <>
                        <div className="relative h-[212px] overflow-hidden rounded-3xl bg-blueBrand-600 p-4 text-white">
                          <span className="absolute -bottom-14 -right-12 h-48 w-48 rounded-full bg-sun" aria-hidden />
                          <div className="relative font-display text-[27px] font-extrabold leading-[1.02]">{headline}</div>
                          <div className="absolute bottom-4 left-4 rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-blueBrand-700">{when}</div>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/mascots/lamb-wave.webp" alt="" className="absolute -bottom-2 -right-3 h-32 w-32" />
                        </div>
                        <button type="button" data-tap="sunday" onClick={() => open("lesson")} className="rounded-2xl bg-white p-3 text-left shadow-soft">
                          <div className="flex items-center gap-2.5">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sun-soft text-[#9A6400]"><BookOpen className="h-5 w-5" aria-hidden /></span>
                            <span className="min-w-0"><span className="block text-[10px] font-bold text-ink/60">This Sunday{own ? `, ${own.name}` : ""}</span><span className="block font-display text-[15px] font-bold leading-tight">{lesson.title}</span></span>
                            <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-blueBrand-600" aria-hidden />
                          </div>
                        </button>
                        <button type="button" onClick={() => open("games")} className="relative flex h-24 items-center overflow-hidden rounded-2xl bg-sun p-3.5 text-left">
                          <span className="font-display text-[17px] font-extrabold leading-tight">Bible games<br />in the Kids Zone</span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/mascots/lion-happy.webp" alt="" className="absolute -right-1 top-0 h-28 w-28" />
                        </button>
                        {ev ? (
                          <button type="button" onClick={() => open("event")} className="flex items-center gap-2.5 rounded-2xl bg-white p-3 text-left shadow-soft">
                            <DateChip date={ev.date} />
                            <span className="min-w-0"><span className="block text-[10px] font-bold text-ink/60">Coming up</span><span className="block truncate font-display text-[14px] font-bold">{ev.title}</span></span>
                          </button>
                        ) : null}
                      </>
                    ) : null}

                    {/* ---------- CLASSES ---------- */}
                    {page === "classes" ? (
                      <>
                        <Title over="Classes">A place for every age</Title>
                        {shown.length ? (
                          <div className="grid grid-cols-2 gap-2">
                            {shown.map((c, i) => (
                              <div key={c.id}>
                                <button type="button" data-tap={c.id === own?.id ? "class" : undefined} onClick={() => open("lesson")} className="block w-full overflow-hidden rounded-2xl bg-white text-left shadow-soft">
                                  <span className="relative block h-[70px] overflow-hidden" style={{ background: c.color || "#2563EB" }}>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={`/mascots/${CLASS_PICS[i % 6]}-idle.webp`} alt="" className="absolute -bottom-5 right-0 h-[84px] w-[84px]" />
                                  </span>
                                  <span className="block p-2.5"><span className="block font-display text-[14px] font-bold leading-tight">{c.name}</span><span className="text-[10.5px] text-ink/60">{c.ageRange}</span></span>
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <button type="button" data-tap="class" onClick={() => open("lesson")} className="rounded-2xl bg-white p-4 text-left font-display text-[15px] font-bold shadow-soft">This week’s lesson</button>
                        )}
                      </>
                    ) : null}

                    {/* ---------- LESSON ---------- */}
                    {page === "lesson" ? (
                      <>
                        <BackLink onClick={() => open("classes", true)}>{own?.name ?? "Classes"}</BackLink>
                        <Title over={lesson.bibleRef}>{lesson.title}</Title>
                        <div className="rounded-2xl bg-sun-soft p-3">
                          <div className="text-[10px] font-extrabold text-[#7A4F00]">Memory verse</div>
                          <Verse words={words} playing={playing && full} onEnd={() => setPlaying(false)} />
                          <div className="mt-1 text-[10.5px] font-bold text-[#7A4F00]">{lesson.memoryRef}</div>
                          <button type="button" data-tap="verse" onClick={() => setPlaying((v) => !v)} className="mt-2 flex w-full items-center gap-2 rounded-full bg-white px-1.5 py-1.5 text-[11px] font-bold">
                            <span className={cn("grid h-7 w-7 place-items-center rounded-full text-white transition-colors", playing ? "bg-blueBrand-600" : "bg-ink")}>{playing ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}</span>
                            <span className="flex h-5 flex-1 items-center gap-[2px]" aria-hidden>
                              {Array.from({ length: 24 }, (_, i) => (
                                <span key={i} className={cn("w-[3px] rounded-full", playing ? "bg-blueBrand-600" : "bg-ink/25", playing && full && "pm-wave")} style={{ height: `${30 + ((i * 37) % 60)}%`, animationDelay: `${(i % 6) * 0.09}s` }} />
                              ))}
                            </span>
                            <span className="pr-2">{playing ? "Playing" : "Listen"}</span>
                          </button>
                        </div>
                        <div className="rounded-2xl bg-white p-3 shadow-soft">
                          <div className="flex items-center justify-between font-display text-[14px] font-bold">{lesson.activityTitle || "Try it at home"}<span className="rounded-full bg-sky-soft px-2 py-0.5 font-sans text-[10px] font-extrabold tabular-nums text-blueBrand-700">{done.length}/{steps.length}</span></div>
                          <div className="mt-1.5 grid gap-1">
                            {steps.map((x, i) => {
                              const on = done.includes(i);
                              return (
                                <button key={i} type="button" data-tap={`step-${i}`} aria-pressed={on} onClick={() => tick(i)} className="flex items-start gap-2 rounded-xl p-1.5 text-left text-[11.5px] leading-snug">
                                  <span className={cn("mt-px grid h-5 w-5 shrink-0 place-items-center rounded-lg ring-2 transition", on ? "bg-blueBrand-600 text-white ring-blueBrand-600" : "bg-white ring-ink/20")}>{on ? <motion.span initial={full ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 16 }}><Check className="h-3.5 w-3.5" aria-hidden /></motion.span> : null}</span>
                                  <span className={cn("line-clamp-2 transition", on && "text-ink/55 line-through")}>{x}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    ) : null}

                    {/* ---------- KIDS ZONE ---------- */}
                    {page === "games" ? (
                      <div className="grid gap-2.5">
                        <div className="flex items-center gap-2 text-[11px] font-extrabold">
                          <Star className="h-4 w-4 fill-sun text-sun" aria-hidden />
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10"><motion.div className="h-full rounded-full bg-sun" initial={false} animate={{ width: `${Math.min(100, ((xp % 180) / 180) * 100)}%` }} transition={{ duration: full ? 0.7 : 0, ease: "easeOut" }} /></div>
                          <motion.span key={xp} initial={full ? { scale: 1.3 } : false} animate={{ scale: 1 }} className="origin-right tabular-nums">{xp} XP</motion.span>
                        </div>
                        <div className="relative grid justify-items-center overflow-hidden rounded-3xl bg-blueBrand-600 px-3 pb-3 pt-1 text-white">
                          <Buddy kind="lamb" color="#F8FAFC" accent="#FBCFE8" mood={picked === null ? "think" : picked === q.right ? "cheer" : "sad"} size={150} look={false} />
                          {picked === q.right && full ? <Party /> : null}
                          {/* only the question changes; the mascot stays where it is */}
                          <motion.div key={qi} initial={full && qi ? { x: 22, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }} className="w-full">
                          <div className="mt-1 grid min-h-[45px] content-center text-center font-display text-[18px] font-extrabold leading-tight text-balance">{q.q}</div>
                          <div className="mt-2.5 grid w-full gap-1.5">
                            {q.a.map((a, i) => (
                              <button
                                key={a}
                                type="button"
                                data-tap={`a-${i}`}
                                onClick={() => answer(i)}
                                className={cn("flex min-h-10 items-center justify-between rounded-xl px-3 text-left text-[13px] font-bold", picked === null ? "bg-white text-ink" : i === q.right ? "bg-sun text-ink" : "bg-white/25 text-white")}
                              >
                                {a} {picked !== null && i === q.right ? <Check className="h-4 w-4" aria-hidden /> : null}
                              </button>
                            ))}
                          </div>
                          </motion.div>
                        </div>
                        <AnimatePresence>
                          {picked !== null ? (
                            <motion.div initial={full ? { y: 16, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                              <button type="button" data-tap="next" onClick={() => { setPicked(null); setQi((n) => n + 1); }} className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-ink py-2.5 text-[13px] font-extrabold text-white">
                                {picked === q.right ? "Well done! Next question" : "Try the next one"} <ArrowRight className="h-4 w-4" aria-hidden />
                              </button>
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                      </div>
                    ) : null}

                    {/* ---------- BLOG ---------- */}
                    {page === "blog" ? (
                      <>
                        <Title over="Blog">News from our classes</Title>
                        {post ? (
                          <div className="rounded-2xl bg-white p-3 shadow-soft">
                            <div className="flex items-center gap-2">
                              {author?.photo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={sized(author.photo, 60, 60)} alt="" className="h-7 w-7 rounded-full object-cover" />
                              ) : null}
                              <div className="text-[11px] font-bold leading-tight">{author?.name ?? "Children's Ministry"}<div className="font-normal text-ink/60">{fmtDate(post.date, { day: "numeric", month: "short" })}</div></div>
                            </div>
                            <p className="mt-2 line-clamp-2 text-[11.5px] leading-snug text-ink/80">{post.body}</p>
                            {post.images?.[0] ? (
                              <div className="relative mt-2">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={sized(post.images[0], 400, 300)} alt="" className="aspect-[16/10] w-full rounded-xl bg-paper object-cover" />
                                <AnimatePresence>
                                  {pop && full ? (
                                    <motion.span key={pop.n} initial={{ scale: 0.3, opacity: 0, y: 30 }} animate={{ scale: [0.3, 1.25, 1, 1], opacity: [0, 1, 1, 0], y: [30, 0, 0, -26] }} transition={{ duration: 1.3, times: [0, 0.25, 0.7, 1] }} className="pointer-events-none absolute inset-0 grid place-items-center text-6xl" aria-hidden>{pop.e}</motion.span>
                                  ) : null}
                                </AnimatePresence>
                              </div>
                            ) : null}
                            <div className="mt-2 flex items-center gap-1.5 whitespace-nowrap text-[11.5px] font-bold">
                              {[...new Set(["❤️", ...mine])].map((e) => {
                                const on = mine.includes(e);
                                return (
                                  // the pop is on the wrapper: the button inside keeps its own press effect (two animations never share an element)
                                  <motion.span key={e} initial={full ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 22 }} className="inline-flex">
                                    <button type="button" data-tap={`r-${e}`} onClick={() => react(e)} aria-pressed={on} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 ring-1", on ? "bg-sky-soft text-blueBrand-700 ring-blueBrand-300" : "bg-paper ring-transparent")}>
                                      <span aria-hidden>{e}</span> {(e === "❤️" ? Math.max(1, (post.reactions?.["❤️"] as number) || 1) : 0) + (on ? 1 : 0)}
                                    </button>
                                  </motion.span>
                                );
                              })}
                              <button type="button" data-tap="react" onClick={() => setPicker((v) => !v)} aria-expanded={picker} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1.5", picker ? "bg-ink text-white" : "bg-paper")}><SmilePlus className="h-3.5 w-3.5" aria-hidden /> React</button>
                              <span className="inline-flex items-center gap-1 px-1 text-ink/60"><MessageCircle className="h-3.5 w-3.5" aria-hidden /> {mine.length ? null : "Comment"}</span>
                            </div>
                            <AnimatePresence initial={false}>
                              {picker ? (
                                <motion.div initial={full ? { height: 0, opacity: 0 } : false} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                                  <div className="mt-2 rounded-xl bg-paper p-1.5">
                                    <div data-tap="search" className="flex h-8 items-center gap-1.5 rounded-lg bg-white px-2 text-[12px] font-semibold ring-1 ring-ink/10"><Search className="h-3.5 w-3.5 text-ink/50" aria-hidden /> {word || <span className="font-normal text-ink/50">Type a word</span>}{word && full ? <span className="pm-caret -ml-1 h-3.5 w-px bg-blueBrand-600" aria-hidden /> : null}</div>
                                    <div className="mt-1 flex h-9 gap-0.5">
                                      {(FOUND[word] ?? FOUND[""]).map((e, i) => (
                                        <button key={e} type="button" data-tap={`found-${i}`} aria-label={`React with ${e}`} onClick={() => react(e)} className="pm-found grid h-9 w-8 shrink-0 place-items-center rounded-lg text-xl">{e}</button>
                                      ))}
                                    </div>
                                  </div>
                                </motion.div>
                              ) : null}
                            </AnimatePresence>
                          </div>
                        ) : <div className="rounded-2xl bg-white p-4 text-center text-[12px] font-bold text-ink/60 shadow-soft">Posts from the classes show here.</div>}
                      </>
                    ) : null}

                    {/* ---------- EVENTS ---------- */}
                    {page === "events" ? (
                      <>
                        <Title over="Events">Come and join us</Title>
                        {evs.length ? evs.map((e, i) => (
                          <div key={e.id}>
                            <button type="button" data-tap={`event-${i}`} onClick={() => open("event")} className="flex w-full items-center gap-2.5 rounded-2xl bg-white p-2.5 text-left shadow-soft">
                              <DateChip date={e.date} />
                              <span className="min-w-0 flex-1 text-[11px] leading-tight"><span className="block truncate font-display text-[14px] font-bold">{e.title}</span><span className="text-ink/60">{fmtDate(e.date, { weekday: "long" })}, {fmtTime(e.startTime)}</span></span>
                              {added && i === 0 ? <CalendarCheck className="h-4 w-4 shrink-0 text-blueBrand-600" aria-label="In your calendar" /> : null}
                            </button>
                          </div>
                        )) : <div className="rounded-2xl bg-white p-4 text-center text-[12px] font-bold text-ink/60 shadow-soft">No events coming up. Check back soon.</div>}
                      </>
                    ) : null}
                    {page === "event" && ev ? (
                      <>
                        <BackLink onClick={() => open("events", true)}>Events</BackLink>
                        <div className="overflow-hidden rounded-2xl bg-white shadow-soft">
                          {ev.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={sized(ev.image, 400, 220)} alt="" className="aspect-[16/9] w-full bg-paper object-cover" />
                          ) : null}
                          <div className="p-3">
                            <div className="font-display text-[18px] font-extrabold leading-tight">{ev.title}</div>
                            <div className="mt-1.5 grid gap-1 text-[11.5px] text-ink/70">
                              <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" aria-hidden /> {fmtDate(ev.date, { weekday: "long", day: "numeric", month: "long" })}, {fmtTime(ev.startTime)}</span>
                              {ev.location ? <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /> {ev.location}</span> : null}
                            </div>
                            <Week date={ev.date} on={added} full={full} />
                            <button type="button" data-tap="add" onClick={save} className={cn("mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-extrabold", added ? "bg-sky-soft text-blueBrand-700" : "bg-blueBrand-600 text-white")}>
                              {added ? <><Check className="h-4 w-4" aria-hidden /> In your calendar</> : <><CalendarDays className="h-4 w-4" aria-hidden /> Add to calendar</>}
                            </button>
                          </div>
                        </div>
                      </>
                    ) : null}
                  </Sheet>
                </AnimatePresence>
              </div>

              {/* the site's menu, sliding down from the header */}
              <AnimatePresence>
                {menu ? (
                  <motion.nav aria-label="Preview menu" initial={{ y: "-101%" }} animate={{ y: 0 }} exit={{ y: "-101%" }} transition={{ duration: full ? 0.38 : 0.01, ease: [0.32, 0.72, 0, 1] }} className="absolute inset-x-0 bottom-[38px] top-[74px] z-20 grid content-start gap-0.5 bg-cream px-3 pt-2">
                    {MENU.map(({ k, label, Icon, to }) => (
                      <button key={k} type="button" data-tap={`m-${k}`} onClick={() => to && open(to)} className={cn("flex min-h-[46px] items-center gap-3 rounded-2xl px-3 text-left font-display text-[18px] font-extrabold", to && PATH[to].split("/")[1] === PATH[page].split("/")[1] && "text-blueBrand-700")}>
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-white text-blueBrand-600 shadow-soft"><Icon className="h-4 w-4" aria-hidden /></span> {label}
                      </button>
                    ))}
                  </motion.nav>
                ) : null}
              </AnimatePresence>

              {/* toast */}
              <AnimatePresence>
                {toast ? (
                  <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} className="absolute inset-x-8 bottom-[52px] z-30 flex items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2 text-[12px] font-bold text-white shadow-lg" role="status">
                    <Sparkles className="h-3.5 w-3.5 text-sun" aria-hidden /> {toast}
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* the browser's address bar: shows which page of the site you are on */}
              <div className="absolute inset-x-0 bottom-0 z-30 bg-cream pb-3.5 pt-1.5" aria-hidden>
                <div className="mx-auto flex h-6 w-[80%] items-center justify-center gap-1 rounded-full bg-white text-[10px] font-semibold text-ink/70 shadow-soft"><Lock className="h-2.5 w-2.5" /><span className="truncate">{SITE_URL.replace(/^https?:\/\//, "")}<span className="text-blueBrand-700">{PATH[page]}</span></span></div>
                <span className="absolute bottom-1 left-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-ink/80" />
              </div>

              {/* the hand; its fingertip is the point (0,0) */}
              <motion.div aria-hidden data-hand className="pointer-events-none absolute left-0 top-0 z-40" style={{ x: hand.x, y: hand.y }} initial={false} animate={{ opacity: full && tour && hand.show ? 1 : 0 }} transition={{ duration: 0.25 }}>
                {hand.ripple ? <span key={hand.ripple} className="pm-tap absolute -left-6 -top-6 h-12 w-12 rounded-full bg-blueBrand-500/40" /> : null}
                <motion.svg width="44" height="50" viewBox="0 0 44 50" className="absolute -left-[15px] -top-[5px]" style={{ scale: shape, rotate: hand.tilt, transformOrigin: "15px 5px", overflow: "visible" }}>
                  {/* a painted shadow, not a CSS filter: iPhone Safari redraws filtered shapes every frame and they flicker */}
                  <path transform="translate(1.500 5)" d="M15 4c2.4 0 4.2 1.9 4.2 4.2v12.1c.7-.6 1.6-.9 2.6-.9 1.7 0 3.1 1 3.8 2.4.7-.5 1.5-.7 2.4-.7 1.9 0 3.5 1.2 4 2.9.6-.3 1.200-.4 1.900-.4 2.400 0 4.200 1.900 4.200 4.200V34c0 7.200-5.300 12.500-12.300 12.500h-2.400c-4.100 0-7-1.500-9.300-4.700l-7.500-10.500c-1.400-2-.9-4.500.9-5.700 1.200-.8 2.600-.8 3.700-.1V8.200C10.800 5.900 12.700 4 15 4Z" fill="#0B1530" stroke="#0B1530" strokeWidth="3" strokeLinejoin="round" opacity=".13" />
                  <path d="M15 4c2.4 0 4.2 1.9 4.2 4.2v12.1c.7-.6 1.6-.9 2.6-.9 1.7 0 3.1 1 3.8 2.4.7-.5 1.5-.7 2.4-.7 1.9 0 3.5 1.2 4 2.9.6-.3 1.200-.4 1.900-.4 2.400 0 4.200 1.900 4.200 4.200V34c0 7.200-5.300 12.500-12.300 12.500h-2.400c-4.100 0-7-1.500-9.300-4.700l-7.500-10.500c-1.400-2-.9-4.500.9-5.700 1.200-.8 2.600-.8 3.700-.1V8.200C10.800 5.900 12.700 4 15 4Z" fill="#fff" stroke="#0B1530" strokeWidth="2.400" strokeLinejoin="round" />
                  <path d="M20.500 32v6M26 32v6M31.500 32v6" stroke="#0B1530" strokeWidth="1.800" strokeLinecap="round" opacity=".28" />
                </motion.svg>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* which part of the tour this is, and what the hand is doing (no controls: it runs by itself) */}
      <div className="mx-auto mt-4 h-[5.75rem] max-w-[17rem] text-center" aria-live="off">
        {full ? (
          <>
            <div className="flex justify-center gap-1.5" aria-hidden>
              {chapters.map((c, i) => (
                <span key={c.key} className={cn("h-1.5 rounded-full transition-all duration-500", i === hand.chapter ? "w-7 bg-sun" : cn("w-1.5", tone === "dark" ? "bg-white/30" : "bg-ink/20"))} />
              ))}
            </div>
            <p className={cn("mt-2 text-sm font-semibold leading-snug text-balance", tone === "dark" ? "text-white/85" : "text-ink/75")}>
              {tour ? <><b className={cn("font-display font-extrabold", tone === "dark" ? "text-white" : "text-ink")}>{chapters[hand.chapter]?.title}</b><br />{hand.caption}</> : "Your turn. Tap around, it works"}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}

const EASE = [0.32, 0.72, 0, 1] as const;
const SHEET: Variants = {
  // zIndex changes at once: the arriving page is on top when pushed, underneath when going back
  enter: (v: Via) => (v === "push" ? { x: "100%", zIndex: 2 } : v === "pop" ? { x: "-26%", zIndex: 0 } : { x: 0, zIndex: 2 }),
  here: { x: 0, transition: { duration: 0.42, ease: EASE } },
  leave: (v: Via) => (v === "push" ? { x: "-26%", zIndex: 0, transition: { duration: 0.42, ease: EASE, zIndex: { duration: 0 } } } : v === "pop" ? { x: "100%", zIndex: 2, transition: { duration: 0.42, ease: EASE, zIndex: { duration: 0 } } } : { x: 0, zIndex: 0, transition: { duration: 0 } }),
};

/** one page of the little website: an opaque sheet that slides over (or off) the one before it, like a phone browser */
function Sheet({ via, children }: { via: Via; children: React.ReactNode }) {
  const here = useIsPresent();
  return (
    <motion.div
      data-pane={here ? "" : undefined}
      data-leaving={here ? undefined : ""}
      inert={!here}
      custom={via}
      variants={SHEET}
      initial="enter"
      animate="here"
      exit="leave"
      className="pm-pane absolute inset-0 overflow-y-auto overflow-x-hidden bg-cream px-3 pb-4 pt-1.5 shadow-[-10px_0_24px_-10px_rgba(11,21,48,.22)]"
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5">{children}</div>
    </motion.div>
  );
}

function BackLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" data-tap="back" onClick={onClick} className="inline-flex items-center gap-1 justify-self-start rounded-full bg-white px-3 py-1.5 text-[11px] font-bold shadow-soft">
      <ArrowLeft className="h-3 w-3" aria-hidden /> {children}
    </button>
  );
}

function Title({ over, children }: { over: string; children: React.ReactNode }) {
  return (
    <div className="px-0.5">
      <div className="text-[10px] font-extrabold text-blueBrand-700">{over}</div>
      <div className="font-display text-[22px] font-extrabold leading-[1.05] text-ink">{children}</div>
    </div>
  );
}

/** the memory verse lights up word by word while it plays */
function Verse({ words, playing, onEnd }: { words: string[]; playing: boolean; onEnd: () => void }) {
  const [n, setN] = useState(-1);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (!playing) return;
    let i = -1;
    const t = setInterval(() => {
      i++;
      if (i > words.length) {
        clearInterval(t);
        setN(-1);
        end.current();
      } else setN(i);
    }, 260);
    return () => {
      clearInterval(t);
      setN(-1);
    };
  }, [playing, words.length]);
  return (
    <p className="mt-0.5 font-display text-[15px] font-bold leading-snug">
      “{words.map((x, i) => <span key={i} className={cn("rounded px-px transition-colors duration-200", playing && i === n ? "bg-blueBrand-600 text-white" : playing && i < n ? "text-blueBrand-700" : "")}>{x}{i < words.length - 1 ? " " : ""}</span>)}”
    </p>
  );
}

function DateChip({ date }: { date: string }) {
  return (
    <span className="grid h-11 w-11 shrink-0 content-center justify-items-center rounded-xl bg-[#FFE8E1] leading-none text-[#B23A0E]">
      <span className="font-display text-[17px] font-extrabold">{fmtDate(date, { day: "numeric" })}</span>
      <span className="text-[9px] font-extrabold">{fmtDate(date, { month: "short" })}</span>
    </span>
  );
}

/** the event's week; a heart drops onto its day when it is saved */
function Week({ date, on, full }: { date: string; on: boolean; full: boolean }) {
  const d = new Date(`${date}T12:00:00`), monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return (
    <div className="mt-2.5 grid grid-cols-7 rounded-xl bg-paper p-1 text-center" aria-hidden>
      {["M", "T", "W", "T", "F", "S", "S"].map((l, i) => {
        const x = new Date(monday);
        x.setDate(monday.getDate() + i);
        const it = x.getDate() === d.getDate();
        return (
          <span key={i} className="relative grid justify-items-center text-[9px] font-bold text-ink/55">
            {l}
            <span className={cn("grid h-7 w-7 place-items-center rounded-full text-[12px] text-ink transition-colors", it && (on ? "text-white" : "ring-2 ring-blueBrand-600"))}><span className="relative z-[1]">{x.getDate()}</span></span>
            {it && on ? <motion.span initial={full ? { y: -34, scale: 1.7, opacity: 0 } : false} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 17 }} className="absolute bottom-[-2px] grid h-8 w-8 place-items-center"><Heart className="h-8 w-8 fill-[#E5532D] text-[#E5532D]" /></motion.span> : null}
          </span>
        );
      })}
    </div>
  );
}

/** a handful of paper bits when the answer is right, and the points flying up to the counter */
function Party() {
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2, far = 80 + ((i * 37) % 50);
        return <motion.span key={i} className="absolute left-1/2 top-[84px] h-2 w-2 rounded-[3px]" style={{ background: ["#FFC53D", "#FF7A59", "#FFFFFF", "#93C5FD"][i % 4] }} initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: Math.cos(a) * far, y: Math.sin(a) * far * 0.8 + 46, opacity: [1, 1, 0], rotate: 200 + i * 40 }} transition={{ duration: 1.25, ease: [0.15, 0.7, 0.4, 1] }} />;
      })}
      <motion.span className="absolute right-6 top-24 rounded-full bg-sun px-2.5 py-1 font-display text-[14px] font-extrabold text-ink" initial={{ y: 10, scale: 0, opacity: 0 }} animate={{ y: [10, -10, -90], scale: [0, 1.15, 0.8], opacity: [0, 1, 0] }} transition={{ duration: 1.3, times: [0, 0.3, 1] }}>+10 XP</motion.span>
    </span>
  );
}
