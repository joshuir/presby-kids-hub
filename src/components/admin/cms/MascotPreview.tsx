"use client";

import { useState } from "react";
import { Buddy, mascot3dProps, type Mood } from "@/components/games/Mascot";
import type { MascotDoc } from "@/lib/cms/types";
import { cn } from "@/lib/cn";

const MOODS: Mood[] = ["idle", "happy", "cheer", "wave", "think", "sad"];

/** Live preview of a mascot in the CMS editor: the 3D character with every mood, plus the still picture shown while 3D loads. */
export function MascotPreview({ mascot }: { mascot: Partial<MascotDoc> }) {
  const [mood, setMood] = useState<Mood>("idle");
  const [size, setSize] = useState<"big" | "tile">("big");
  const kind = (mascot.kind ?? "lamb") as MascotDoc["kind"];
  const color = mascot.color || "#F59E0B";
  return (
    <div className="rounded-2xl border border-slate-200 bg-[var(--color-cream)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Live preview — drag it, tap it, spin it</div>
        <div className="flex gap-1" role="group" aria-label="Preview size">
          {(["big", "tile"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} className={cn("h-8 rounded-lg px-2.5 text-xs font-semibold", size === s ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200")}>
              {s === "big" ? "Game size" : "Picker tile"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-center gap-8 py-2">
        <div className="text-center">
          <Buddy key={`${mascot.model3d}-${size}`} kind={kind} color={color} accent={mascot.accent} mood={mood} size={size === "big" ? 200 : 58} interactive={size === "big"} title={mascot.name} {...mascot3dProps(mascot)} />
          <div className="mt-1 text-xs text-slate-500">3D</div>
        </div>
        <div className="text-center">
          <Buddy kind={kind} color={color} accent={mascot.accent} mood={mood} size={size === "big" ? 120 : 58} flat look={false} />
          <div className="mt-1 text-xs text-slate-500">Picture (while loading / 3D off)</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-1.5" role="group" aria-label="Mood">
        {MOODS.map((m) => (
          <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className={cn("h-9 rounded-full px-3 text-sm font-semibold capitalize", mood === m ? "bg-blueBrand-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200")}>
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
