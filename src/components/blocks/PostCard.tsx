"use client";

import { clip } from "@/lib/emoji";
import { useSettings } from "@/lib/site";
import { EmojiPicker } from "@/components/ui/EmojiPicker";
import { allowComments, allowReactions } from "@/lib/switches";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, Heart, Link2, MapPin, MessageCircle, Pin, Plus, Share2, SmilePlus } from "lucide-react";
import type { EventDoc, PostDoc, TeacherDoc } from "@/lib/cms/types";
import { Avatar } from "./Teachers";
import { AddToCalendar } from "./EventCard";
import { CommentSheet, CommentThread } from "./Comments";
import { VideoEmbed } from "@/components/ui/VideoEmbed";
import { AlbumArt } from "@/components/art/Illustrations";
import { getCommentCounts, getReactionTotals, react as sendReaction, REACTIONS, type Reaction } from "@/lib/cms/client";
import { fmtDate, fmtTime } from "@/lib/format";
import { sized } from "@/lib/img";
import { cn } from "@/lib/cn";

const MINE = "cm-reacts-v2";
const NAMES: Record<string, string> = { "❤️": "Love", "🙏": "Amen", "🙌": "Praise", "😂": "Haha", "😮": "Wow", "👏": "Clap", "🔥": "Fire", "😊": "Smile", "🥰": "Adore", "🎉": "Celebrate", "✨": "Sparkle", "🌟": "Star", "🌈": "Rainbow", "🕊️": "Peace", "💪": "Strong", "🤗": "Hug" };
const LABEL = (e: string) => NAMES[e] ?? `${e} reaction`;

function readMine(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(MINE) ?? "{}");
  } catch {
    return {};
  }
}

/** Shared live counts: CMS starting counts + everyone's taps (stored in the database). */
function useReactions(post: PostDoc) {
  const [server, setServer] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<string[]>([]);
  // emoji being saved right now: only a second tap on the same one waits
  const busy = useRef(new Set<string>());
  useEffect(() => {
    let alive = true;
    getReactionTotals().then((all) => alive && setServer(all[post.id] ?? {}));
    setMine(readMine()[post.id] ?? []);
    return () => {
      alive = false;
    };
  }, [post.id]);
  const counts: Record<string, number> = {};
  // every emoji anyone used on this post (quick picks and their own), not just the quick-pick list
  new Set([...Object.keys(post.reactions ?? {}), ...Object.keys(server)]).forEach((e) => {
    const n = (post.reactions?.[e] ?? 0) + (server[e] ?? 0);
    if (n > 0) counts[e] = n;
  });
  /** Adds or takes back a reaction. Shows at once; if the server doesn't save it, it is undone and the reason returned. */
  const toggle = async (e: Reaction): Promise<string> => {
    if (busy.current.has(e)) return "";
    busy.current.add(e);
    const on = readMine()[post.id]?.includes(e) ?? false;
    const keep = (add: boolean) => {
      const all = readMine();
      const list = (all[post.id] ?? []).filter((x) => x !== e);
      all[post.id] = add ? [...list, e] : list;
      setMine(all[post.id]);
      try {
        localStorage.setItem(MINE, JSON.stringify(all));
      } catch {}
    };
    const bump = (n: number) => setServer((s) => ({ ...s, [e]: Math.max(0, (s[e] ?? 0) + n) }));
    keep(!on);
    bump(on ? -1 : 1);
    try {
      const n = await sendReaction(post.id, e, on ? -1 : 1);
      setServer((s) => ({ ...s, [e]: n }));
      return "";
    } catch (err) {
      keep(on);
      bump(on ? 1 : -1);
      const m = String((err as Error)?.message ?? err);
      return /lots of/i.test(m) ? m : /Invalid reaction/i.test(m) ? "That emoji couldn’t be added. Please try another one." : "That didn’t save. Check your connection and try again.";
    } finally {
      busy.current.delete(e);
    }
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { counts, mine, toggle, total };
}

/** Reaction picker: 16 quick reactions, and a "+" that opens the searchable emoji list. */
function ReactionPicker({ mine, onPick, onClose, startCustom = false }: { mine: string[]; onPick: (e: Reaction) => void; onClose: () => void; startCustom?: boolean }) {
  const [custom, setCustom] = useState(startCustom);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      className="absolute bottom-full left-0 z-20 mb-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-3xl bg-white p-2 shadow-card ring-1 ring-ink/10 sm:w-[26.5rem]"
      role="group"
      aria-label="Choose a reaction"
    >
      <div className="grid grid-cols-6 gap-0.5 sm:grid-cols-9">
        {REACTIONS.map((e, i) => (
          <motion.button
            key={e}
            type="button"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: i * 0.018 }}
            aria-label={`${LABEL(e)}${mine.includes(e) ? " (selected)" : ""}`}
            title={LABEL(e)}
            aria-pressed={mine.includes(e)}
            onClick={() => onPick(e)}
            className={cn("grid h-11 w-11 place-items-center rounded-full text-[1.55rem] transition hover:-translate-y-1 hover:scale-125", mine.includes(e) && "bg-sky-soft")}
          >
            {e}
          </motion.button>
        ))}
        <button
          type="button"
          onClick={() => setCustom((c) => !c)}
          aria-expanded={custom}
          aria-label="Find another emoji"
          title="Find another emoji"
          className={cn("grid h-11 w-11 place-items-center rounded-full border-2 border-dashed transition", custom ? "border-blueBrand-600 bg-sky-soft text-blueBrand-700" : "border-ink/25 text-ink/70 hover:border-blueBrand-600 hover:text-blueBrand-700")}
        >
          <Plus className="h-5 w-5" aria-hidden />
        </button>
      </div>
      {custom ? <EmojiPicker className="mt-1 !p-1 !ring-0" onPick={onPick} /> : null}
    </motion.div>
  );
}

export function PostCard({ post, author, event, compact, index = 0 }: { post: PostDoc; author?: TeacherDoc; event?: EventDoc; compact?: boolean; index?: number }) {
  const { counts, mine, toggle, total } = useReactions(post);
  const site = useSettings();
  const R = allowReactions(site);
  const C = allowComments(site);
  const [picker, setPicker] = useState(false);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [nComments, setNComments] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [burst, setBurst] = useState<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      setSaved((JSON.parse(localStorage.getItem("cm-saved") ?? "[]") as string[]).includes(post.id));
    } catch {}
    getCommentCounts().then((c) => setNComments(c[post.id] ?? 0));
  }, [post.id]);

  const [own, setOwn] = useState(false);
  const pick = (e: Reaction) => {
    if (!mine.includes(e)) {
      setBurst(e);
      setTimeout(() => setBurst(null), 700);
    }
    void toggle(e).then((why) => {
      if (!why) return;
      setNote(why);
      setTimeout(() => setNote(""), 3600);
    });
    setPicker(false);
    setOwn(false);
  };

  const share = async () => {
    const url = `${location.origin}/blog/#${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title: "Children's Ministry", text: clip(post.body, 120), url });
      else {
        await navigator.clipboard.writeText(url);
        setNote("Link copied");
        setTimeout(() => setNote(""), 1800);
      }
    } catch {}
  };

  const toggleSave = () => {
    const next = !saved;
    setSaved(next);
    try {
      const list = new Set<string>(JSON.parse(localStorage.getItem("cm-saved") ?? "[]"));
      if (next) list.add(post.id);
      else list.delete(post.id);
      localStorage.setItem("cm-saved", JSON.stringify([...list]));
    } catch {}
  };

  const openComments = () => {
    if (window.matchMedia("(max-width: 639px)").matches) setSheet(true);
    else setShowComments((v) => !v);
  };

  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e]) => e);
  const imgs = post.images ?? [];

  const body = (
    <>
      <header className="flex items-center gap-3">
        {author ? <Avatar t={author} size={44} i={index} /> : null}
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{author?.name ?? "Children's Ministry"}</div>
          <div className="truncate text-xs text-ink/55">{author?.role} · {fmtDate(post.date, { day: "numeric", month: "short" })}</div>
        </div>
        {post.pinned === "yes" && !compact ? <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-sun-soft px-2.5 py-1 text-xs font-bold text-[#9A6400]"><Pin className="h-3 w-3" aria-hidden /> Pinned</span> : null}
      </header>
      <p className={cn("mt-3 whitespace-pre-line text-[16px] leading-7 text-ink/85", compact && "line-clamp-3")}>{post.body}</p>
      {post.kind === "verse" && post.verse ? (
        <blockquote className="mt-3 rounded-2xl bg-blueBrand-600 p-5 text-white">
          <p className="font-display text-xl font-bold leading-snug">“{post.verse}”</p>
          <footer className="mt-2 text-sm font-bold text-white/70">{post.verseRef}</footer>
        </blockquote>
      ) : null}
      {post.kind === "event" && event ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-sun-soft p-3">
          <span className="block h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white">
            {event.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sized(event.logo || event.image, 120, 120)} alt="" className="h-full w-full object-cover" />
            ) : null}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold">{event.title}</div>
            <div className="flex items-center gap-1 text-xs text-ink/60"><MapPin className="h-3 w-3" aria-hidden />{fmtDate(event.date, { day: "numeric", month: "short" })} · {fmtTime(event.startTime)} · {event.location}</div>
          </div>
          {!compact ? <div className="w-full sm:w-auto"><AddToCalendar e={event} /></div> : null}
        </div>
      ) : null}
      {imgs.length ? (
        <div className={cn("mt-3 grid gap-1.5 overflow-hidden rounded-2xl", imgs.length > 1 && !compact && "grid-cols-2", imgs.length === 3 && !compact && "grid-rows-2")}>
          {imgs.slice(0, compact ? 1 : 4).map((src, k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={sized(src, 900)} alt="" loading="lazy" className={cn("w-full object-cover", imgs.length === 3 && k === 0 && !compact ? "row-span-2 h-full" : "aspect-[4/3]")} />
          ))}
        </div>
      ) : post.kind === "photo" ? (
        <AlbumArt seed={index + 2} className="mt-3 aspect-[4/3] w-full rounded-2xl" label="Class activity illustration" />
      ) : null}
      {post.kind === "video" && post.videoUrl && !compact ? <div className="mt-3"><VideoEmbed url={post.videoUrl} title="Video" /></div> : null}
      {post.audioUrl && !compact ? <audio controls preload="none" src={post.audioUrl} className="mt-3 w-full" /> : null}
    </>
  );

  if (compact) {
    return (
      <Link href={`/blog/#${post.id}`} data-cursor="Read" data-tilt="4" className="card block h-full p-5">
        {body}
        <div className="mt-4 flex items-center gap-3 text-sm text-ink/55">
          <span><span aria-hidden>{top.join("")}</span> {total}</span>
          {nComments ? <span className="inline-flex items-center gap-1"><MessageCircle className="h-4 w-4" aria-hidden /> {nComments}</span> : null}
        </div>
      </Link>
    );
  }

  return (
    <article id={post.id} className="card scroll-mt-40 p-4 sm:p-6">
      {body}

      {/* reaction chips — every one is tappable */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {R && Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .map(([e, n]) => {
            const on = mine.includes(e);
            return (
              <motion.button
                layout
                key={e}
                type="button"
                onClick={() => pick(e as Reaction)}
                aria-pressed={on}
                aria-label={`${LABEL(e)} — ${n}${on ? ", you reacted" : ""}`}
                className={cn("tap relative inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold ring-1 transition", on ? "bg-sky-soft text-blueBrand-700 ring-blueBrand-300" : "bg-paper text-ink/70 ring-transparent hover:ring-ink/15")}
              >
                <span className="text-base leading-none" aria-hidden>{e}</span>
                <span className="tabular-nums">{n}</span>
                <AnimatePresence>
                  {burst === e ? (
                    <motion.span aria-hidden className="pointer-events-none absolute -top-1 left-2 text-xl" initial={{ y: 0, opacity: 1, scale: 1 }} animate={{ y: -34, opacity: 0, scale: 1.6 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
                      {e}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </motion.button>
            );
          })}
        {R ? (
          <button type="button" onClick={() => { setOwn(true); setPicker(true); }} aria-label="Add a reaction — any emoji" title="Add any emoji" className="tap inline-flex h-8 items-center gap-1 rounded-full border-2 border-dashed border-ink/20 px-2.5 text-sm font-extrabold text-ink/60 transition hover:border-blueBrand-600 hover:text-blueBrand-700">
            <Plus className="h-4 w-4" aria-hidden /><SmilePlus className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
        <span className="ml-auto text-sm text-ink/50">
          {C && nComments ? <button type="button" onClick={openComments} className="tap hover:underline">{nComments} comment{nComments === 1 ? "" : "s"}</button> : null}
          {note ? <span role="status" className="ml-2 font-bold text-blueBrand-700">{note}</span> : null}
        </span>
      </div>

      <div className={cn("relative mt-3 grid gap-1 border-t border-ink/5 pt-2", ["grid-cols-[minmax(0,1fr)]", "grid-cols-[repeat(2,minmax(0,1fr))]", "grid-cols-[repeat(3,minmax(0,1fr))]", "grid-cols-[repeat(4,minmax(0,1fr))]"][(R ? 2 : 0) + (C ? 1 : 0)])}>
        {R ? <><div className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && setPicker(true)} onPointerLeave={() => setPicker(false)}>
          <button
            type="button"
            aria-pressed={mine.includes("❤️")}
            onClick={() => pick("❤️")}
            onContextMenu={(e) => {
              e.preventDefault();
              setPicker(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setPicker(true);
              }
            }}
            className={cn("flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold hover:bg-paper sm:text-base", mine.includes("❤️") ? "text-[#E11D48]" : "text-ink/70")}
          >
            <Heart className={cn("h-5 w-5 shrink-0", mine.includes("❤️") && "fill-current")} aria-hidden /> <span className="truncate">{mine.includes("❤️") ? "Loved" : "Love"}</span>
          </button>
          <AnimatePresence>{picker ? <ReactionPicker mine={mine} onPick={pick} startCustom={own} onClose={() => { setPicker(false); setOwn(false); }} /> : null}</AnimatePresence>
        </div>
        <button type="button" onClick={() => setPicker((p) => !p)} aria-expanded={picker} className="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold text-ink/70 hover:bg-paper sm:text-base">
          <SmilePlus className="h-5 w-5 shrink-0" aria-hidden /> <span className="truncate">React</span>
        </button></> : null}
        {C ? <button type="button" onClick={openComments} aria-expanded={showComments} className="flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold text-ink/70 hover:bg-paper sm:text-base">
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden /> <span className="truncate">Comment</span>
        </button> : null}
        <div className="flex">
          <button type="button" onClick={share} aria-label="Share" className="flex min-h-11 flex-1 items-center justify-center rounded-xl py-2.5 text-ink/70 hover:bg-paper">
            {typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="h-5 w-5" aria-hidden /> : <Link2 className="h-5 w-5" aria-hidden />}
          </button>
          <button type="button" onClick={toggleSave} aria-pressed={saved} aria-label={saved ? "Saved" : "Save"} className={cn("flex min-h-11 flex-1 items-center justify-center rounded-xl py-2.5 hover:bg-paper", saved ? "text-blueBrand-700" : "text-ink/70")}>
            <Bookmark className={cn("h-5 w-5", saved && "fill-current")} aria-hidden />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {C && showComments ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 border-t border-ink/5 pt-4">
              <CommentThread postId={post.id} onCount={setNComments} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <CommentSheet postId={post.id} open={C && sheet} onClose={() => setSheet(false)} onCount={setNComments} title={`Comments on ${author?.name.split(" ")[0] ?? "this"}'s post`} />
      <p className="sr-only">Press the up arrow on Love, or right-click it, to choose a different reaction.</p>
    </article>
  );
}
