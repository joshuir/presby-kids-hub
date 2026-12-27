"use client";

import { clip, initialsOf } from "@/lib/emoji";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock, Heart, Loader2, Pencil, Send, Share2, ShieldCheck, Trash2, X } from "lucide-react";
import {
  addCommunityPost, communityPosts, deleteCommunityPost, editCommunityPost, getReactionTotals, myCommunityPosts, notReady, react, type CommunityPost,
} from "@/lib/cms/client";
import { useContent } from "@/lib/useContent";
import { EmojiTool } from "@/components/ui/EmojiPicker";
import { cn } from "@/lib/cn";

const LIKED = "cm-wall-liked";
const NAME = "cm-wall-name";
const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * The Kids' wall: children (with a first name or nickname and their class) and families can post short messages.
 * Every post is read by a teacher before anyone else sees it; edits go back to a teacher too. Like WhatsApp,
 * you can edit or delete your own posts from the device you wrote them on — nothing else identifies you.
 */
export function CommunityWall() {
  const classes = useContent("classes");
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);
  const [mine, setMine] = useState<CommunityPost[]>([]);
  const [likes, setLikes] = useState<Record<string, number>>({});
  const [liked, setLiked] = useState<string[]>([]);
  const [off, setOff] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const [pub, my, totals] = await Promise.all([communityPosts(), myCommunityPosts(), getReactionTotals(true)]);
      setPosts(pub ?? []);
      setMine(my ?? []);
      setLikes(Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v["❤️"] ?? 0])));
    } catch (e) {
      if (notReady(e)) setOff(true);
      else setErr((e as Error).message);
      setPosts([]);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- posts come from the database; likes from this device's storage
    void load();
    try {
      setLiked(JSON.parse(localStorage.getItem(LIKED) ?? "[]"));
    } catch {}
  }, [load]);

  const like = async (id: string) => {
    const on = !liked.includes(id);
    const next = on ? [...liked, id] : liked.filter((x) => x !== id);
    setLiked(next);
    setLikes((l) => ({ ...l, [id]: Math.max(0, (l[id] ?? 0) + (on ? 1 : -1)) }));
    try {
      localStorage.setItem(LIKED, JSON.stringify(next));
      await react(id, "❤️", on ? 1 : -1);
    } catch {
      /* the count catches up next time */
    }
  };

  if (off) {
    return (
      <div className="card p-6 text-center">
        <ShieldCheck className="mx-auto text-blueBrand-600" aria-hidden="true" />
        <p className="mt-2 font-display text-xl font-extrabold">The Kids&apos; wall opens soon</p>
        <p className="mt-1 text-ink/60">Children and families will be able to share what they learned — every post checked by a teacher first.</p>
      </div>
    );
  }

  const pending = mine.filter((p) => p.status !== "approved");
  const mineIds = new Set(mine.map((p) => p.id));
  return (
    <div className="grid gap-4">
      <Composer classes={(classes ?? []).map((c) => c.name)} onPosted={load} />
      {err ? <p role="alert" className="card p-4 font-bold text-[#C2410C]">{err}</p> : null}
      {pending.length ? (
        <section aria-label="Your posts waiting for a teacher" className="grid gap-3">
          {pending.map((p) => <Post key={p.id} p={p} own onChanged={load} />)}
        </section>
      ) : null}
      {posts === null ? <p className="load-late py-8 text-center text-ink/55">Loading the wall…</p> : null}
      {posts?.map((p) => (
        <Post key={p.id} p={p} own={mineIds.has(p.id)} onChanged={load} likes={likes[p.id] ?? 0} liked={liked.includes(p.id)} onLike={() => like(p.id)} />
      ))}
      {posts && !posts.length && !pending.length ? <p className="card p-6 text-ink/60">No posts yet — be the first to share what you learned on Sunday!</p> : null}
    </div>
  );
}

function Composer({ classes, onPosted }: { classes: string[]; onPosted: () => void }) {
  const [name, setName] = useState("");
  const [cls, setCls] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(NAME) ?? "{}");
      if (s.name) setName(s.name);
      if (s.cls) setCls(s.cls);
    } catch {}
  }, []);
  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await addCommunityPost(name.trim().split(/\s+/)[0] ?? "", cls, text.trim());
      try {
        localStorage.setItem(NAME, JSON.stringify({ name: name.trim().split(/\s+/)[0], cls }));
      } catch {}
      setText("");
      setMsg({ ok: true, t: "Thank you! A teacher will read your post before it appears." });
      onPosted();
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="card p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void send();
      }}
    >
      <h2 className="font-display text-xl font-extrabold">Share what you learned</h2>
      <p className="mt-1 text-sm text-ink/60">Use your first name or a nickname only. Don&apos;t share your school, address, phone number or photos of people.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-bold">
          First name or nickname
          <input value={name} maxLength={30} required autoComplete="off" onChange={(e) => setName(e.target.value.replace(/[<>]/g, ""))} className="h-12 rounded-2xl bg-paper px-4 text-base outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500" />
        </label>
        <label className="grid gap-1 text-sm font-bold">
          My class (optional)
          <select value={cls} onChange={(e) => setCls(e.target.value)} className="h-12 rounded-2xl bg-paper px-3 text-base outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500">
            <option value="">Choose…</option>
            {classes.map((c) => <option key={c}>{c}</option>)}
            <option>Parent or family</option>
          </select>
        </label>
      </div>
      <label className="mt-2 grid gap-1 text-sm font-bold">
        Your message
        <textarea ref={box} value={text} maxLength={1000} required minLength={2} rows={3} onChange={(e) => setText(e.target.value)} placeholder="Today I learned that…" className="rounded-2xl bg-paper px-4 py-3 text-base outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500" />
      </label>
      <EmojiTool target={box} value={text} onChange={setText} max={1000} className="mt-1" />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || text.trim().length < 2 || !name.trim()} className="btn btn-primary disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} Send to a teacher
        </button>
        <span className="text-xs tabular-nums text-ink/45">{text.length}/1000</span>
      </div>
      {msg ? <p role={msg.ok ? "status" : "alert"} className={cn("mt-2 text-sm font-bold", msg.ok ? "text-blueBrand-700" : "text-[#C2410C]")}>{msg.t}</p> : null}
    </form>
  );
}

function Post({ p, own, onChanged, likes = 0, liked = false, onLike }: { p: CommunityPost; own: boolean; onChanged: () => void; likes?: number; liked?: boolean; onLike?: () => void }) {
  const [edit, setEdit] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(p.body);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const approved = !p.status || p.status === "approved";

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      await editCommunityPost(p.id, text.trim());
      setEdit(false);
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    if (!window.confirm("Delete this post for everyone? This can't be undone.")) return;
    setBusy(true);
    try {
      await deleteCommunityPost(p.id);
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  const share = async () => {
    const url = `${location.origin}/blog/#${p.id}`;
    try {
      if (navigator.share) await navigator.share({ title: "From the Kids' wall", text: clip(p.body, 120), url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* closed the share sheet */
    }
  };

  return (
    <article id={p.id} className={cn("card scroll-mt-32 p-4 sm:p-5", !approved && "border-2 border-dashed border-ink/15 bg-paper/60")}>
      <header className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sky-soft font-display font-extrabold text-blueBrand-700" aria-hidden="true">{initialsOf(p.name || "?", 1)}</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{p.name}{own ? <span className="ml-1.5 rounded-full bg-blueBrand-50 px-2 py-0.5 text-[11px] font-extrabold text-blueBrand-700">You</span> : null}</p>
          <p className="text-xs text-ink/50">{[p.className, when(p.createdAt), p.edited ? "edited" : ""].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      {!approved ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink/70">
          <Clock size={13} aria-hidden="true" /> {p.status === "rejected" ? `Not shared${p.note ? ` — ${p.note}` : ""}` : "Waiting for a teacher"}
        </p>
      ) : null}
      {edit ? (
        <div className="mt-3">
          <label className="sr-only" htmlFor={`e-${p.id}`}>Edit your post</label>
          <textarea ref={box} id={`e-${p.id}`} value={text} maxLength={1000} rows={3} onChange={(e) => setText(e.target.value)} className="w-full rounded-2xl bg-paper px-4 py-3 text-base outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500" />
          <EmojiTool target={box} value={text} onChange={setText} max={1000} />
          <p className="mt-1 text-xs text-ink/50">After you save, a teacher reads it again before it shows.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={busy || text.trim().length < 2} onClick={save} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-blueBrand-600 px-4 text-sm font-bold text-white disabled:opacity-50"><Check size={16} aria-hidden="true" /> Save</button>
            <button type="button" onClick={() => { setEdit(false); setText(p.body); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-paper px-4 text-sm font-bold"><X size={16} aria-hidden="true" /> Cancel</button>
          </div>
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-line text-[17px] leading-relaxed">{p.body}</p>
      )}
      {err ? <p role="alert" className="mt-2 text-sm font-bold text-[#C2410C]">{err}</p> : null}
      <footer className="mt-3 flex flex-wrap items-center gap-1">
        {approved && onLike ? (
          <button type="button" onClick={onLike} aria-pressed={liked} className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold", liked ? "bg-[#FFE4E6] text-[#BE123C]" : "hover:bg-paper")}>
            <Heart size={18} className={liked ? "fill-current" : ""} aria-hidden="true" /> <span className="tabular-nums">{likes || ""}</span><span className="sr-only">{liked ? "Unlike" : "Like"}</span>
          </button>
        ) : null}
        {approved ? (
          <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold hover:bg-paper"><Share2 size={18} aria-hidden="true" /> {copied ? "Link copied" : "Share"}</button>
        ) : null}
        {own && !edit ? (
          <span className="ml-auto flex gap-1">
            <button type="button" onClick={() => setEdit(true)} aria-label="Edit my post" className="grid h-11 w-11 place-items-center rounded-full hover:bg-paper"><Pencil size={17} aria-hidden="true" /></button>
            <button type="button" onClick={del} disabled={busy} aria-label="Delete my post" className="grid h-11 w-11 place-items-center rounded-full text-[#C2410C] hover:bg-[#FFF1EC]"><Trash2 size={17} aria-hidden="true" /></button>
          </span>
        ) : null}
      </footer>
    </article>
  );
}
