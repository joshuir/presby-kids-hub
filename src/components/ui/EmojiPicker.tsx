"use client";

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { Search, Smile, X } from "lucide-react";
import { firstEmoji, insertAt, loadEmoji, searchEmoji, type EmojiRow } from "@/lib/emoji";
import { cn } from "@/lib/cn";

const FAVOURITES = ["🙏", "❤️", "🙌", "😊", "🎉", "👏", "✝️", "📖", "⛪", "🕊️", "🌈", "🌟", "🐑", "🦁", "😇", "🎶", "🥳", "💪", "🤗", "😂", "🥰", "🔥", "👍", "🎂"];
const GROUPS: [string, number[] | null][] = [["Favourites", null], ["Faces", [0]], ["People", [1]], ["Animals", [3]], ["Food", [4]], ["Play", [6]], ["Places", [5]], ["Things", [7]], ["Signs", [8]]];

/**
 * Find an emoji by typing a word ("pray", "heart", "lion") or browse by group. Everything shown here is a real button
 * that hands over exactly one emoji, so it doesn't depend on what the device's own keyboard suggests — and if someone
 * does use their keyboard's emoji (or a suggestion it offers for the word), that emoji is taken from the box as well.
 */
export function EmojiPicker({ onPick, onClose, autoFocus = true, className }: { onPick: (emoji: string) => void; onClose?: () => void; autoFocus?: boolean; className?: string }) {
  const id = useId();
  const [rows, setRows] = useState<EmojiRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState(0);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    loadEmoji().then((r) => alive && setRows(r)).catch(() => alive && setFailed(true));
    if (autoFocus) box.current?.focus({ preventScroll: true });
    return () => {
      alive = false;
    };
  }, [autoFocus]);

  const typed = q.trim();
  const list = useMemo(() => {
    if (typed) return rows ? searchEmoji(rows, typed) : [];
    const g = GROUPS[group][1];
    if (!g) return FAVOURITES;
    return (rows ?? []).filter((r) => g.includes(r[2])).map((r) => r[0]);
  }, [rows, typed, group]);

  const read = (text: string) => {
    const e = firstEmoji(text);
    if (e) {
      // an emoji from the device's own keyboard, or its suggestion for the word being typed
      setQ("");
      onPick(e);
    } else {
      setQ(text);
      setAt(0);
    }
  };
  const move = (k: string) => {
    const cells = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    if (!cells.length) return;
    const cols = Math.max(1, cells.findIndex((c) => c.offsetTop > cells[0].offsetTop));
    const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
    if (k === "ArrowUp" && at < cols) return box.current?.focus();
    const n = Math.max(0, Math.min(cells.length - 1, at + step[k]));
    setAt(n);
    cells[n].focus();
  };

  return (
    <div
      role="group"
      aria-label="Emoji"
      data-emoji-picker
      className={cn("rounded-2xl bg-white p-2 text-ink ring-1 ring-ink/10", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && onClose) {
          e.stopPropagation();
          e.nativeEvent.stopImmediatePropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-1">
        <label htmlFor={`${id}-q`} className="sr-only">Search emoji by word</label>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/45" aria-hidden />
          <input
            ref={box}
            id={`${id}-q`}
            type="text"
            value={q}
            onChange={(e) => read(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                // never send the form this sits in; take the best match instead
                e.preventDefault();
                // (typed faster than the list arrives? wait for it)
                if (typed) void loadEmoji().then((r) => {
                  const best = searchEmoji(r, typed)[0];
                  if (!best) return;
                  setQ("");
                  onPick(best);
                }).catch(() => {});
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setAt(0);
                grid.current?.querySelector<HTMLButtonElement>("button")?.focus();
              }
            }}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Search: pray, heart, lion…"
            className="h-11 w-full rounded-xl bg-paper pl-9 pr-3 text-base outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500"
          />
        </div>
        {onClose ? <button type="button" onClick={onClose} aria-label="Close emoji" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-paper"><X className="h-5 w-5" aria-hidden /></button> : null}
      </div>
      {!typed ? (
        <div className="pm-pane mt-1.5 flex gap-1 overflow-x-auto" role="group" aria-label="Emoji groups">
          {GROUPS.map(([l], i) => (
            <button key={l} type="button" aria-pressed={group === i} onClick={() => { setGroup(i); setAt(0); grid.current?.scrollTo(0, 0); }} className={cn("min-h-11 shrink-0 rounded-full px-3 text-xs font-bold transition", group === i ? "bg-blueBrand-600 text-white" : "text-ink/65 hover:bg-paper")}>{l}</button>
          ))}
        </div>
      ) : null}
      <div
        ref={grid}
        data-lenis-prevent
        className="mt-1.5 grid max-h-[11.5rem] grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] overflow-y-auto overscroll-contain"
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            move(e.key);
          }
        }}
      >
        {list.map((e, i) => (
          <button key={e} type="button" tabIndex={i === Math.min(at, list.length - 1) ? 0 : -1} onFocus={() => setAt(i)} onClick={() => onPick(e)} aria-label={nameOf(rows, e)} title={nameOf(rows, e)} data-emoji={e} className="grid h-11 place-items-center rounded-xl text-2xl leading-none transition hover:bg-sky-soft focus-visible:bg-sky-soft active:scale-90">
            {e}
          </button>
        ))}
      </div>
      <p role="status" className={cn("px-1 text-xs text-ink/60", !(failed || (typed && rows && !list.length) || (!rows && (typed || group))) && "sr-only")}>
        {failed ? "The emoji list couldn’t load. Your keyboard’s emoji still work in the box above." : !rows && (typed || group) ? "Loading emoji…" : typed ? (list.length ? `${list.length} emoji for “${typed}”` : `Nothing for “${typed}”. Try another word, like “happy” or “star”.`) : ""}
      </p>
    </div>
  );
}

const names = new WeakMap<EmojiRow[], Map<string, string>>();
function nameOf(rows: EmojiRow[] | null, e: string) {
  if (!rows) return e;
  if (!names.has(rows)) names.set(rows, new Map(rows.map((r) => [r[0], r[1].split(" ").slice(0, 3).join(" ")])));
  return names.get(rows)!.get(e) ?? e;
}

/**
 * The "Add emoji" button for a text box. Remembers where the cursor was before the picker took over, puts the emoji
 * there, and leaves the cursor just after it, so several can be added in a row.
 */
export function EmojiTool({ target, value, onChange, max, className, label = "Add emoji", icon = false }: { target: RefObject<HTMLTextAreaElement | HTMLInputElement | null>; value: string; onChange: (v: string) => void; max?: number; className?: string; label?: string; /** just the smiley, for the end of a one-line box; put it and the box in a `flex flex-wrap` row */ icon?: boolean }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const caret = useRef<[number, number] | null>(null);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const keep = () => {
      caret.current = [el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length];
    };
    const ev = ["select", "keyup", "click", "input", "blur"] as const;
    ev.forEach((n) => el.addEventListener(n, keep));
    return () => ev.forEach((n) => el.removeEventListener(n, keep));
  }, [target]);

  const add = (e: string) => {
    const v = latest.current;
    const [a, b] = caret.current ?? [v.length, v.length];
    const r = insertAt(v, e, a, b, max);
    if (!r) return setNote("There’s no room for another emoji. Shorten your message a little first.");
    setNote("");
    latest.current = r.value;
    caret.current = [r.caret, r.caret];
    onChange(r.value);
    // once the box holds the new text, put the cursor back (without stealing focus from the picker)
    requestAnimationFrame(() => {
      const el = target.current;
      if (!el) return;
      el.setSelectionRange(r.caret, r.caret);
      caret.current = [r.caret, r.caret];
      el.scrollTop = el.scrollHeight * (r.caret / Math.max(1, r.value.length)) - el.clientHeight / 2;
    });
  };
  const close = () => {
    setOpen(false);
    const el = target.current;
    el?.focus({ preventScroll: true });
    if (caret.current) el?.setSelectionRange(...caret.current);
  };
  return (
    <div className={icon ? "contents" : className}>
      <button type="button" aria-label={icon ? label : undefined} title={icon ? label : undefined} aria-expanded={open} onClick={() => (open ? close() : setOpen(true))} className={cn("inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-bold transition", icon ? "h-11 w-11 shrink-0" : "min-h-11 px-3", open ? "bg-sky-soft text-blueBrand-700" : "text-ink/70 hover:bg-paper")}>
        <Smile className="h-5 w-5" aria-hidden /> {icon ? null : label}
      </button>
      {open ? <EmojiPicker className={icon ? "basis-full" : "mt-1"} onPick={add} onClose={close} /> : null}
      {note ? <p role="alert" className="mt-1 basis-full text-xs font-bold text-[#C2410C]">{note}</p> : null}
    </div>
  );
}

/** A one-line or several-line box with the emoji button built in. For any plain text field on the site or in the CMS. */
export function EmojiField({ value, onChange, rows, max, className, ...rest }: { value: string; onChange: (v: string) => void; rows?: number; max?: number; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value" | "rows" | "className">) {
  const box = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {rows ? <textarea ref={box} {...rest} rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className={cn(className, "min-w-0 flex-1")} /> : <input ref={box} type="text" {...rest} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className={cn(className, "min-w-0 flex-1")} />}
      <EmojiTool icon target={box} value={value} onChange={onChange} max={max} />
    </span>
  );
}
