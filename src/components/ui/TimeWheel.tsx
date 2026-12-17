"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Apple-style scroll wheel for picking a time (HH:MM, 24h stored, shown 12h). Two snap-scrolling
 * columns with a centre band; scroll, swipe, click a row, or use the arrow keys. A plain text box
 * is kept alongside for people who'd rather type. Value "" = no time.
 */
const ROW = 40; // px per row
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINS = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, "0");
const label12 = (h: number) => `${((h + 11) % 12) + 1} ${h >= 12 ? "pm" : "am"}`;

function Column({ values, value, onChange, fmt, name }: { values: number[]; value: number; onChange: (v: number) => void; fmt: (v: number) => string; name: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const settle = useRef<number | undefined>(undefined);
  const idx = Math.max(0, values.indexOf(value));
  // keep the wheel on the current value (also when it changes from outside)
  useEffect(() => {
    const el = ref.current;
    if (el && Math.round(el.scrollTop / ROW) !== idx) el.scrollTo({ top: idx * ROW });
  }, [idx]);
  useEffect(() => () => window.clearTimeout(settle.current), []);
  const onScroll = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)));
      if (values[i] !== value) onChange(values[i]);
    }, 90);
  };
  const step = (d: number) => {
    const i = Math.min(values.length - 1, Math.max(0, idx + d));
    onChange(values[i]);
  };
  return (
    <div className="relative">
      <ul
        ref={ref}
        role="listbox"
        aria-label={name}
        aria-activedescendant={`tw-${name}-${value}`}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
          if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
        }}
        data-lenis-prevent
        className="no-scrollbar h-[200px] w-24 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl py-[80px] outline-none focus-visible:ring-2 focus-visible:ring-blueBrand-500"
        style={{ maskImage: "linear-gradient(180deg,transparent,#000 35%,#000 65%,transparent)" }}
      >
        {values.map((v) => (
          <li
            key={v}
            id={`tw-${name}-${v}`}
            role="option"
            aria-selected={v === value}
            onClick={() => onChange(v)}
            className={cn("grid h-10 cursor-pointer snap-center place-items-center text-lg tabular-nums transition", v === value ? "font-extrabold text-ink" : "font-semibold text-ink/40")}
          >
            {fmt(v)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TimeWheel({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [h, m] = /^\d{1,2}:\d{2}$/.test(value) ? value.split(":").map(Number) : [9, 0];
  const mm = MINS.includes(m) ? m : Math.round(m / 5) * 5 % 60;
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", off);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", off);
    };
  }, [open]);
  const set = (hh: number, mi: number) => onChange(`${pad(hh)}:${pad(mi)}`);
  return (
    <div ref={box} className={cn("relative", className)}>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={`${label}: ${value ? label12(h).replace(" ", `:${pad(m)} `) : "not set"} — choose with a wheel`}
          className="inline-flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-black/15 bg-white px-3 text-left font-semibold"
        >
          <Clock className="h-4 w-4 text-black/50" aria-hidden />
          {value ? `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? "pm" : "am"}` : <span className="text-black/40">Choose a time</span>}
        </button>
        <input
          aria-label={`${label} (type HH:MM)`}
          className="min-h-11 w-24 rounded-xl border border-black/15 bg-white px-3 tabular-nums"
          value={value}
          placeholder="HH:MM"
          onChange={(e) => onChange(e.target.value.replace(/[^\d:]/g, "").slice(0, 5))}
        />
      </div>
      {open ? (
        <div role="dialog" aria-label={`Choose ${label.toLowerCase()}`} className="absolute left-0 z-40 mt-2 rounded-2xl bg-white p-3 shadow-card ring-1 ring-black/10">
          <div className="relative flex items-center gap-1">
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-10 -translate-y-1/2 rounded-xl bg-sky-soft" />
            <div className="relative"><Column name="Hour" values={HOURS} value={h} onChange={(v) => set(v, mm)} fmt={label12} /></div>
            <span className="relative text-lg font-extrabold">:</span>
            <div className="relative"><Column name="Minutes" values={MINS} value={mm} onChange={(v) => set(h, v)} fmt={pad} /></div>
          </div>
          <div className="mt-2 flex justify-between gap-2">
            <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="min-h-11 rounded-full px-4 text-sm font-bold text-black/55 hover:bg-black/5">Clear</button>
            <button type="button" onClick={() => { if (!value) set(h, mm); setOpen(false); }} className="min-h-11 rounded-full bg-ink px-5 text-sm font-bold text-white">Done</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
