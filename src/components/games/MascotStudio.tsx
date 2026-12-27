"use client";

import { EmojiTool } from "@/components/ui/EmojiPicker";
import { useEffect, useRef, useState } from "react";
import { Eraser, Glasses, Hand, Palette, Shirt, Sparkles } from "lucide-react";
import { firstEmoji } from "@/lib/cms/client";
import { emojiHint } from "@/lib/emoji";
import { cn } from "@/lib/cn";
import type { Outfit } from "./Mascot";

type Slot = keyof Outfit;

const SLOTS: { key: Slot; label: string; icon: typeof Shirt; ideas: string[] }[] = [
  { key: "hat", label: "On the head", icon: Sparkles, ideas: ["🎩", "👒", "🎓", "👑", "🌸", "⛑️"] },
  { key: "face", label: "On the face", icon: Glasses, ideas: ["🕶️", "👓", "🥸", "🤿"] },
  { key: "neck", label: "Round the neck", icon: Shirt, ideas: ["🎀", "🧣", "📿", "🏅", "🌼"] },
  { key: "hand", label: "In the hand", icon: Hand, ideas: ["🎈", "⚽", "📖", "🌻", "🍎", "⭐"] },
];

/**
 * Mascot customiser: a free colour picker for body and details, plus four emoji slots filled from the
 * device's own emoji keyboard (or a few quick ideas). Every change shows on the mascot straight away;
 * all of it stays on this device.
 */
export function MascotStudio({
  color,
  accent,
  outfit,
  swatches,
  onColor,
  onAccent,
  onOutfit,
}: {
  color: string;
  accent: string;
  outfit: Outfit;
  swatches: string[];
  onColor: (c: string) => void;
  onAccent: (c: string) => void;
  onOutfit: (o: Outfit) => void;
}) {
  const [slot, setSlot] = useState<Slot>("hat");
  const [val, setVal] = useState("");
  const [err, setErr] = useState("");
  const [hint, setHint] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // the hint depends on the device, so it is set after hydration (static export)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHint(emojiHint()), []);

  const put = (s: Slot, e: string) => {
    const next = { ...outfit };
    if (e) next[s] = e;
    else delete next[s];
    onOutfit(next);
  };
  const current = SLOTS.find((s) => s.key === slot)!;

  return (
    <div className="grid gap-5">
      <fieldset className="min-w-0">
        <legend className="text-sm font-bold">Body colour</legend>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {swatches.map((c) => (
            <button key={c} type="button" aria-label={`Body colour ${c}`} aria-pressed={color.toLowerCase() === c.toLowerCase()} onClick={() => onColor(c)} className={cn("h-11 w-11 rounded-full border border-ink/10 ring-2 ring-offset-2 transition", color.toLowerCase() === c.toLowerCase() ? "ring-ink" : "ring-transparent")} style={{ background: c }} />
          ))}
          <label className="relative grid h-11 w-11 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-ink/25 bg-paper" title="Pick any colour">
            <Palette size={18} aria-hidden="true" />
            <span className="sr-only">Pick any body colour</span>
            <input type="color" value={color} onChange={(e) => onColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="text-sm font-bold">Tummy and ears</legend>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={!accent} onClick={() => onAccent("")} className={cn("h-11 rounded-full px-4 text-sm font-bold", !accent ? "bg-ink text-white" : "bg-paper")}>Mascot’s own</button>
          {["#FFFFFF", "#FDE68A", "#FBCFE8", "#BAE6FD", "#FED7AA"].map((c) => (
            <button key={c} type="button" aria-label={`Tummy colour ${c}`} aria-pressed={accent.toLowerCase() === c.toLowerCase()} onClick={() => onAccent(c)} className={cn("h-11 w-11 rounded-full border border-ink/10 ring-2 ring-offset-2 transition", accent.toLowerCase() === c.toLowerCase() ? "ring-ink" : "ring-transparent")} style={{ background: c }} />
          ))}
          <label className="relative grid h-11 w-11 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-ink/25 bg-paper" title="Pick any colour">
            <Palette size={18} aria-hidden="true" />
            <span className="sr-only">Pick any tummy colour</span>
            <input type="color" value={accent || "#ffffff"} onChange={(e) => onAccent(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="text-sm font-bold">Outfit and things to hold</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Where the emoji goes">
          {SLOTS.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={slot === s.key}
                onClick={() => {
                  setSlot(s.key);
                  setVal("");
                  setErr("");
                  input.current?.focus();
                }}
                className={cn("flex min-h-12 items-center gap-2 rounded-2xl px-3 text-left text-sm font-bold transition", slot === s.key ? "bg-blueBrand-600 text-white shadow-[0_4px_0_#173EA8]" : "bg-paper hover:bg-sky-soft")}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/90 text-xl text-ink">{outfit[s.key] || <Icon size={16} aria-hidden="true" />}</span>
                <span className="min-w-0 leading-tight">{s.label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 min-w-0 rounded-2xl bg-paper p-3">
          <label className="grid min-w-0 gap-1.5 text-sm font-bold">
            Emoji for “{current.label.toLowerCase()}”
            <div className="flex min-w-0 gap-2">
              <input
                ref={input}
                value={val}
                enterKeyHint="done"
                autoComplete="off"
                aria-describedby="studio-hint"
                onChange={(e) => {
                  const t = e.target.value;
                  setVal(t);
                  if (!t) return setErr("");
                  const em = firstEmoji(t);
                  if (em) {
                    put(slot, em);
                    setVal("");
                    setErr("");
                  } else setErr("Only emoji work here — try the emoji key on your keyboard");
                }}
                placeholder="Tap, then pick an emoji"
                className="h-12 min-w-0 flex-1 rounded-xl bg-white px-4 text-xl outline-none ring-1 ring-ink/10 focus:ring-2 focus:ring-blueBrand-500"
              />
              <button type="button" onClick={() => put(slot, "")} disabled={!outfit[slot]} className="inline-flex h-12 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-bold ring-1 ring-ink/10 disabled:opacity-40">
                <Eraser size={16} aria-hidden="true" /> Clear
              </button>
            </div>
          </label>
          <EmojiTool target={input} value="" onChange={(t) => { const em = firstEmoji(t); if (em) { put(slot, em); setErr(""); } }} label="Search all emoji" className="mt-1" />
          <p id="studio-hint" className={cn("mt-1.5 text-xs", err ? "font-bold text-[#C2410C]" : "text-ink/55")} role={err ? "alert" : undefined}>{err || hint}</p>
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Quick ideas">
            {current.ideas.map((e) => (
              <button key={e} type="button" aria-label={`Use ${e}`} aria-pressed={outfit[slot] === e} onClick={() => put(slot, e)} className={cn("grid h-11 w-11 place-items-center rounded-xl text-2xl transition", outfit[slot] === e ? "bg-ink" : "bg-white hover:bg-sky-soft")}>{e}</button>
            ))}
          </div>
        </div>
      </fieldset>
    </div>
  );
}
