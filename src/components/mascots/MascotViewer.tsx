"use client";

import { useEffect, useState } from "react";
import { Check, Gamepad2 } from "lucide-react";
import Link from "next/link";
import { CREW, CREW_POSES, crew, crewSrc, isCrew, type CrewId, type CrewPose } from "@/lib/presbyMascots";
import { PresbyAvatar, PresbyMascot } from "./PresbyMascot";
import { setPlayerCrew, playerCrew } from "@/lib/playerCrew";
import { cn } from "@/lib/cn";

const SETS: [string, CrewPose[]][] = [
  ["Turn around", ["main", "front", "side", "back"]],
  ["Feelings", ["happy", "excited", "thinking", "surprised"]],
  ["On the move", ["walking", "running", "dancing", "jumping", "sitting", "waving"]],
];

/** Choose one of the 12 mascots, see every picture of it, and make it your mascot in the games. */
export function MascotViewer() {
  const [id, setId] = useState<CrewId>("lion");
  const [pose, setPose] = useState<CrewPose>("main");
  const [mine, setMine] = useState<string | undefined>();
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("m");
    const saved = playerCrew();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address and the saved choice only exist in the browser
    setMine(saved);
    if (isCrew(q)) setId(q);
    else if (isCrew(saved)) setId(saved);
  }, []);
  const m = crew(id)!;
  const choose = (next: CrewId) => {
    setId(next);
    setPose("main");
    history.replaceState(null, "", `?m=${next}`);
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-10">
      <div className="lg:col-span-2">
        <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Choose a mascot</h2>
        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12" role="group" aria-label="Mascots">
          {CREW.map((c) => (
            <button key={c.id} type="button" aria-pressed={id === c.id} onClick={() => choose(c.id)} className={cn("grid min-w-0 justify-items-center gap-1 rounded-2xl p-2 text-xs font-bold transition", id === c.id ? "bg-blueBrand-600 text-white shadow-[0_4px_0_#173EA8]" : "bg-white ring-1 ring-ink/10 hover:bg-sky-soft")}>
              <PresbyAvatar id={c.id} size={56} />
              <span className="max-w-full truncate">{c.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid content-start justify-items-center rounded-[2rem] p-5 sm:p-8" style={{ background: `color-mix(in srgb, ${m.color} 22%, white)` }}>
        <div className="aspect-[4/5] w-full max-w-[420px]" data-no-drift>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={`${id}-${pose}`} src={crewSrc(id, pose)} alt={`${m.label}: ${CREW_POSES[pose].toLowerCase()}`} width={640} height={800} data-crew-stage className="h-full w-full animate-[fade-in_.25s_ease_backwards] object-contain" />
        </div>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-extrabold">{m.label}</h2>
          <button type="button" aria-pressed={mine === id} onClick={() => { setPlayerCrew(id); setMine(id); }} className={cn("btn", mine === id ? "btn-ghost" : "btn-primary")}>
            {mine === id ? <><Check className="h-5 w-5" aria-hidden /> Your mascot</> : <>Make this my mascot</>}
          </button>
        </div>
        {SETS.map(([title, poses]) => (
          <section key={title} className="mt-6" aria-label={title}>
            <h3 className="font-display text-lg font-extrabold">{title}</h3>
            <div className={cn("mt-2 grid gap-2", poses.length === 4 ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-6")}>
              {poses.map((p) => (
                <button key={p} type="button" aria-pressed={pose === p} onClick={() => setPose(p)} className={cn("grid min-w-0 justify-items-center gap-1 rounded-2xl p-2 text-xs font-bold transition", pose === p ? "bg-ink text-white" : "bg-white ring-1 ring-ink/10 hover:bg-sky-soft")}>
                  <PresbyMascot id={id} pose={p} size={92} alt="" className="max-w-full" />
                  {CREW_POSES[p]}
                </button>
              ))}
            </div>
          </section>
        ))}
        <Link href="/games/#play" className="btn btn-ghost mt-7"><Gamepad2 className="h-5 w-5" aria-hidden /> Play the Bible games</Link>
      </div>
    </div>
  );
}
