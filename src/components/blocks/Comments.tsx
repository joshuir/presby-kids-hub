"use client";

import { allowComments } from "@/lib/switches";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, MessageCircle, Pencil, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { addComment, deleteComment, editComment, getComments, myComments, type CommentItem } from "@/lib/cms/client";
import { initials, useSettings } from "@/lib/site";
import { EmojiTool } from "@/components/ui/EmojiPicker";
import { cn } from "@/lib/cn";

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Approved comments + a form. Everything new waits for an admin before it shows. */
export function CommentThread(props: { postId: string; onCount?: (n: number) => void; autoFocus?: boolean }) {
  const site = useSettings();
  if (!allowComments(site)) return <p className="rounded-2xl bg-paper p-4 text-sm font-semibold text-ink/60">Comments are switched off for now.</p>;
  return <CommentThreadOn {...props} />;
}

function CommentThreadOn({ postId, onCount, autoFocus }: { postId: string; onCount?: (n: number) => void; autoFocus?: boolean }) {
  const s = useSettings();
  const [items, setItems] = useState<CommentItem[] | null>(null);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const open = s.commentsOpen !== "no";
  // this device's own comments on this post (edit / delete, like WhatsApp); quietly empty if the server can't say
  const [mine, setMine] = useState<Awaited<ReturnType<typeof myComments>>>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const loadMine = () => myComments().then((m) => setMine((m ?? []).filter((c) => c.postId === postId))).catch(() => setMine([]));
  const reload = () => {
    getComments(postId).then((c) => { setItems(c); onCount?.(c.length); }).catch(() => {});
    void loadMine();
  };

  useEffect(() => {
    let alive = true;
    getComments(postId)
      .then((c) => {
        if (!alive) return;
        setItems(c);
        onCount?.(c.length);
      })
      .catch(() => alive && setItems([]));
    void loadMine();
    try {
      setName(localStorage.getItem("cm-comment-name") ?? "");
    } catch {}
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);
  useEffect(() => {
    if (autoFocus) setTimeout(() => taRef.current?.focus(), 250);
  }, [autoFocus]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setErr("");
    try {
      await addComment(postId, name.trim(), text.trim());
      try {
        localStorage.setItem("cm-comment-name", name.trim());
      } catch {}
      setText("");
      setState("sent");
      void loadMine();
    } catch (x) {
      setErr((x as Error).message || "Couldn't send — please try again.");
      setState("error");
    }
  };

  return (
    <div>
      {items === null ? (
        <p className="py-3 text-sm text-ink/50">Loading comments…</p>
      ) : items.length ? (
        <ul className="grid gap-3">
          {items.map((c) => (
            <li key={c.id} className="flex gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-soft text-xs font-extrabold text-blueBrand-700" aria-hidden>{initials(c.name)}</span>
              <div className="min-w-0 flex-1">
                <div className="rounded-2xl rounded-tl-md bg-paper px-3.5 py-2.5">
                  <div className="text-sm font-bold">{c.name} <span className="font-normal text-ink/45">· {ago(c.createdAt)}</span></div>
                  <p className="mt-0.5 whitespace-pre-wrap text-[15px] leading-6 text-ink/80">{c.body}</p>
                </div>
                {mine.some((m) => m.id === c.id) ? <OwnTools id={c.id} body={c.body} editing={editing} draft={draft} setEditing={setEditing} setDraft={setDraft} onDone={reload} /> : null}
                {c.reply ? (
                  <div className="ml-4 mt-2 flex gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/logo.png" alt="" className="mt-1 h-6 w-auto" />
                    <div className="rounded-2xl rounded-tl-md bg-blueBrand-50 px-3 py-2 text-sm">
                      <span className="font-bold text-blueBrand-700">{c.replyBy || "Children's Ministry"}</span>
                      <p className="text-ink/80">{c.reply}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-2 text-sm text-ink/55">No comments yet — be the first to encourage our teachers.</p>
      )}

      {mine.filter((m) => m.status !== "approved").length ? (
        <ul className="mt-4 grid gap-2" aria-label="Your comments waiting for a check">
          {mine.filter((m) => m.status !== "approved").map((m) => (
            <li key={m.id} className="rounded-2xl border-2 border-dashed border-ink/10 px-3.5 py-2.5">
              <p className="inline-flex items-center gap-1 text-xs font-bold text-ink/55"><Clock className="h-3.5 w-3.5" aria-hidden /> {m.status === "rejected" ? "Not shared" : "Waiting for a check"} · only you can see this</p>
              <p className="mt-1 whitespace-pre-wrap text-[15px] text-ink/80">{m.body}</p>
              <OwnTools id={m.id} body={m.body} editing={editing} draft={draft} setEditing={setEditing} setDraft={setDraft} onDone={reload} />
            </li>
          ))}
        </ul>
      ) : null}
      {open ? (
        state === "sent" ? (
          <div role="status" className="mt-4 flex items-start gap-3 rounded-2xl bg-[#DCFCE7] p-4 text-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" aria-hidden />
            <div>
              <div className="font-bold">Thank you! Your comment has been sent.</div>
              <p className="text-ink/70">It will appear once a ministry admin has checked it.</p>
              <button type="button" onClick={() => setState("idle")} className="mt-1 font-bold text-blueBrand-700">Write another</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 grid gap-2">
            {s.commentsNote ? <p className="text-xs leading-5 text-ink/55">{s.commentsNote}</p> : null}
            <label className="sr-only" htmlFor={`cn-${postId}`}>Your name</label>
            <input id={`cn-${postId}`} required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (e.g. Ama's mum)" className="h-11 rounded-xl bg-paper px-3.5 text-base outline-none sm:text-[15px] ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500" />
            <div className="relative">
              <label className="sr-only" htmlFor={`ct-${postId}`}>Comment</label>
              <textarea
                ref={taRef}
                id={`ct-${postId}`}
                required
                minLength={2}
                maxLength={600}
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a kind comment…"
                className="w-full resize-none rounded-xl bg-paper px-3.5 py-3 pr-14 text-base outline-none sm:text-[15px] ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500"
              />
              <button type="submit" disabled={state === "sending" || text.trim().length < 2 || !name.trim()} aria-label="Send comment" className="absolute bottom-3 right-2 grid h-10 w-10 place-items-center rounded-full bg-blueBrand-600 text-white transition disabled:opacity-40">
                <Send className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <EmojiTool target={taRef} value={text} onChange={setText} max={600} className="-mt-1" />
            <div className="flex justify-between text-xs text-ink/45">
              <span>{err ? <span role="alert" className="font-bold text-red-700">{err}</span> : "Comments are checked before they appear."}</span>
              <span>{text.length}/600</span>
            </div>
          </form>
        )
      ) : (
        <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-ink/60">Comments are closed on this post.</p>
      )}
    </div>
  );
}

/** Edit or delete one of your own comments. An edit goes back to an admin before it shows again. */
function OwnTools({ id, body, editing, draft, setEditing, setDraft, onDone }: { id: number; body: string; editing: number | null; draft: string; setEditing: (n: number | null) => void; setDraft: (s: string) => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const go = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
      setEditing(null);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (editing === id) {
    return (
      <div className="mt-2">
        <label className="sr-only" htmlFor={`ce-${id}`}>Edit your comment</label>
        <textarea ref={box} id={`ce-${id}`} value={draft} maxLength={600} rows={2} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-xl bg-paper px-3 py-2 text-base sm:text-[15px] outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500" />
        <EmojiTool target={box} value={draft} onChange={setDraft} max={600} />
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <button type="button" disabled={busy || draft.trim().length < 2} onClick={() => go(() => editComment(id, draft.trim()))} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-blueBrand-600 px-3 text-sm font-bold text-white disabled:opacity-50"><Check className="h-4 w-4" aria-hidden /> Save</button>
          <button type="button" onClick={() => setEditing(null)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-paper px-3 text-sm font-bold"><X className="h-4 w-4" aria-hidden /> Cancel</button>
          <span className="text-xs text-ink/50">It will be checked again before it shows.</span>
        </div>
        {err ? <p role="alert" className="text-xs font-bold text-red-700">{err}</p> : null}
      </div>
    );
  }
  return (
    <div className="mt-1 flex items-center gap-1">
      <button type="button" onClick={() => { setEditing(id); setDraft(body); }} className="inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-ink/60 hover:bg-paper"><Pencil className="h-3.5 w-3.5" aria-hidden /> Edit</button>
      <button
        type="button"
        disabled={busy}
        onClick={() => window.confirm("Delete your comment? This can't be undone.") && go(() => deleteComment(id))}
        className="inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-[#C2410C] hover:bg-[#FFF1EC]"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
      </button>
      {err ? <span role="alert" className="text-xs font-bold text-red-700">{err}</span> : null}
    </div>
  );
}

/** Phones: comments open in a bottom sheet so the feed keeps its place. */
export function CommentSheet({ postId, open, onClose, onCount, title }: { postId: string; open: boolean; onClose: () => void; onCount?: (n: number) => void; title?: string }) {
  // the latest close handler, so a parent re-render (e.g. the comment count arriving) never re-runs the open/close effect
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the portal target (document.body) only exists after hydration
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    // remember what opened the sheet so focus goes back there when it closes
    const opener = document.activeElement as HTMLElement | null;
    const k = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);
  // Drawn at the top of the page (portal), not inside the post card: a card's press effect on touch screens
  // (transform: scale) made a fixed panel inside it jump under the finger, so taps on "Close" missed and the
  // sheet seemed impossible to dismiss.
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[85] flex items-end bg-ink/50 sm:items-center sm:justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={() => closeRef.current()}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Comments"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="flex max-h-[88dvh] w-full flex-col rounded-t-[1.8rem] bg-white sm:max-w-lg sm:rounded-[1.8rem]"
          >
            <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-ink/15 sm:hidden" aria-hidden />
            <div className="flex items-center justify-between gap-3 border-b border-ink/5 px-5 py-3">
              <h2 className="flex items-center gap-2 font-display text-lg font-extrabold"><MessageCircle className="h-5 w-5" aria-hidden /> {title ?? "Comments"}</h2>
              <button type="button" onClick={() => closeRef.current()} className="grid h-11 w-11 place-items-center rounded-full bg-paper" aria-label="Close comments"><X className="h-5 w-5" aria-hidden /></button>
            </div>
            <div className={cn("overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4")}>
              <CommentThread postId={postId} onCount={onCount} autoFocus />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
