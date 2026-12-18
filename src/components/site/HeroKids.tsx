"use client";

import { Kid } from "@/components/art/Illustrations";
import { cn } from "@/lib/cn";
import type { HeroAccent } from "@/lib/heroTheme";

/**
 * Children's elements for the page heroes (research: Duolingo ABC's group of kids over a hill and paper
 * clouds, Superr's hand-drawn doodles, Figma's chunky outlined shapes). All decoration: aria-hidden,
 * drawn in SVG (no downloads), motion in CSS with `backwards` fill so nothing can be left hidden, and
 * everything rests under reduced motion (globals.css "Hero children's elements").
 */

const INK = "#0B1530";
const SHIRTS: Record<HeroAccent, string[]> = {
  blue: ["#2563EB", "#FFC53D", "#FF7A59"],
  sun: ["#FFC53D", "#2563EB", "#FF7A59"],
  coral: ["#FF7A59", "#2563EB", "#FFC53D"],
  mint: ["#22C55E", "#FFC53D", "#2563EB"],
};
const SKIN = ["#7A4A2A", "#5A3520", "#8D5A35"];

/** Two or three children peeking over the hill at the bottom of the hero. Desktop/tablet only. */
export function HeroKidsGroup({ accent, layout }: { accent: HeroAccent; layout: "side" | "center" | "plain" }) {
  const shirt = SHIRTS[accent];
  const kid = (i: number, x: number, arms: "up" | "wave" | "down", hair: "puffs" | "short" | "bun", flip = false) => (
    <g key={i} className="hero-kid" style={{ "--k": i } as React.CSSProperties}>
      <Kid x={x} y={96} s={1} shirt={shirt[i % 3]} skin={SKIN[i % 3]} arms={arms} hair={hair} flip={flip} />
    </g>
  );
  const trio = (
    <svg viewBox="0 0 330 170" className="h-full w-full overflow-visible">
      {kid(0, 60, "up", "puffs")}
      {kid(1, 165, "wave", "short", true)}
      {kid(2, 270, "up", "bun")}
    </svg>
  );
  const duo = (flip: boolean) => (
    <svg viewBox="0 0 220 170" className="h-full w-full overflow-visible">
      {kid(flip ? 1 : 0, 60, "wave", flip ? "short" : "puffs", flip)}
      {kid(flip ? 2 : 1, 160, "up", flip ? "bun" : "short", !flip)}
    </svg>
  );
  if (layout === "plain") return null;
  return (
    <div aria-hidden data-hero-kids className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] hidden sm:block">
      {layout === "side" ? (
        <div className="hero-kids absolute bottom-[-18px] left-[4%] h-[110px] w-[214px] sm:h-[128px] sm:w-[248px] lg:left-[6%] lg:h-[150px] lg:w-[290px]">{trio}</div>
      ) : (
        <>
          <div className="hero-kids absolute bottom-[-18px] left-[3%] h-[104px] w-[134px] lg:h-[140px] lg:w-[180px]">{duo(false)}</div>
          <div className="hero-kids absolute bottom-[-18px] right-[3%] h-[104px] w-[134px] lg:h-[140px] lg:w-[180px]">{duo(true)}</div>
        </>
      )}
    </div>
  );
}

/** Hand-drawn crayon doodles that draw themselves in (pathLength=1 + stroke-dashoffset in CSS). */
export function HeroDoodles({ layout, style }: { layout: "side" | "center" | "plain"; /** CMS layout; "scatter" already fills the margins with photos */ style?: string }) {
  const sparkle = (
    <svg viewBox="0 0 60 60" className="h-full w-full overflow-visible" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path pathLength={1} d="M22 6 Q24 20 36 22 Q24 25 22 38 Q19 25 8 22 Q20 20 22 6Z" />
      <path pathLength={1} d="M46 34 Q47 41 53 42 Q47 44 46 50 Q44 44 39 42 Q45 41 46 34Z" />
      <path pathLength={1} d="M48 8 L50 14 M45 11 L53 11" />
    </svg>
  );
  const arrow = (
    <svg viewBox="0 0 160 90" className="h-full w-full overflow-visible" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path pathLength={1} d="M6 70 C 30 20, 80 14, 76 46 C 72 72, 38 62, 52 38 C 66 14, 118 18, 148 44" />
      <path pathLength={1} d="M132 30 L148 44 L128 52" />
    </svg>
  );
  const heart = (
    <svg viewBox="0 0 50 46" className="h-full w-full overflow-visible" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path pathLength={1} d="M25 40 C 6 28, 2 14, 12 8 C 19 4, 24 10, 25 15 C 27 9, 33 3, 40 8 C 49 15, 42 29, 25 40Z" />
    </svg>
  );
  if (style === "scatter") return null;
  return (
    <div aria-hidden className="hero-doodles pointer-events-none absolute inset-0 z-[4]">
      {layout === "center" ? (
        <>
          {/* centred words: doodles stay in the side margins (desktop/tablet) */}
          <div data-depth="-10" data-hero-doodle className="absolute left-[12%] top-[24%] hidden h-16 w-16 sm:block">{sparkle}</div>
          <div data-depth="12" data-hero-doodle className="absolute right-[13%] top-[30%] hidden h-10 w-11 sm:block">{heart}</div>
          <div data-depth="8" data-hero-doodle className="absolute left-[8%] top-[52%] hidden h-[72px] w-[128px] rotate-[18deg] xl:block">{arrow}</div>
        </>
      ) : (
        <>
          {/* words on the left: doodles live in the picture half, clear of any title length */}
          <div data-depth="-10" data-hero-doodle className="absolute left-[52%] top-[14%] hidden h-16 w-16 lg:block">{sparkle}</div>
          <div data-depth="12" data-hero-doodle className="absolute right-[3%] top-[58%] hidden h-10 w-11 lg:block">{heart}</div>
        </>
      )}
    </div>
  );
}

/** Flat paper clouds with an ink outline, drifting slowly across the top of the hero. */
export function HeroClouds({ className }: { className?: string }) {
  const cloud = (w: number, flip = false) => (
    <svg viewBox="0 0 120 60" width={w} height={w / 2} className={cn("overflow-visible", flip && "-scale-x-100")}>
      <path d="M18 50 Q4 50 6 38 Q8 26 22 28 Q24 12 42 12 Q56 4 68 16 Q82 8 92 22 Q112 20 112 38 Q114 52 96 50 Z" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M30 40 Q36 44 42 40" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity=".5" />
    </svg>
  );
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 top-0 z-[3] h-full", className)}>
      {/* right of centre, clear of the breadcrumb (which can be long); not on phones */}
      <div data-depth="-6" className="hero-cloud absolute right-[18%] top-[4%] hidden sm:block lg:left-[60%] lg:right-auto" style={{ "--c": 0 } as React.CSSProperties}>{cloud(96)}</div>
      <div data-depth="-14" className="hero-cloud absolute right-[4%] top-[10%] hidden sm:block lg:left-[47%] lg:right-auto lg:top-[8%]" style={{ "--c": 1 } as React.CSSProperties}>{cloud(70, true)}</div>
    </div>
  );
}
