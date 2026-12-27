"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Mascot3D, type Mascot3DSettings } from "@/components/three/mascot/Mascot3D";
import { isStarter } from "@/components/three/mascot/palette";
import { useSettings } from "@/lib/site";
import { AnimatePresence, motion, useMotionValue, useSpring, type TargetAndTransition } from "framer-motion";
import { useContent } from "@/lib/useContent";
import { useMotionLevel } from "@/components/motion/MotionDirector";
import type { MascotDoc, MascotKind } from "@/lib/cms/types";
import { PresbyMascot } from "@/components/mascots/PresbyMascot";
import { isCrew, type CrewPose } from "@/lib/presbyMascots";
import { cn } from "@/lib/cn";

export type Mood = "idle" | "happy" | "sad" | "cheer" | "think" | "wave";

const EMOJI_KIND: Record<string, MascotKind> = {
  "🐑": "lamb", "🦁": "lion", "🦉": "owl", "🐻": "bear", "🕊️": "dove", "🕊": "dove", "🦊": "fox",
  "🐦": "bird", "🐳": "whale", "🐋": "whale", "🐟": "fish", "🐠": "fish", "🐝": "bee", "🐢": "turtle", "🐰": "bunny", "🐇": "bunny",
  "🦜": "parrot", "🦒": "giraffe", "🦘": "kangaroo", "🐒": "monkey", "🐵": "monkey", "🦓": "zebra", "🐊": "crocodile", "🐦‍⬛": "crow",
};

/** Emoji the child picks with their own keyboard: worn on the head, face and neck, or held in the hand. */
export type Outfit = { hat?: string; face?: string; neck?: string; hand?: string };
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const SWIM: MascotKind[] = ["whale", "fish"];
const BEAKED: MascotKind[] = ["owl", "dove", "bird", "crow"];

// ---------- colour helpers ----------
function hexToRgb(h: string) {
  const m = h.replace("#", "").match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return [200, 200, 200];
  const s = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}
function mix(h: string, to: number, amt: number) {
  const [r, g, b] = hexToRgb(h);
  const f = (c: number) => Math.round(c + (to - c) * amt).toString(16).padStart(2, "0");
  return `#${f(r)}${f(g)}${f(b)}`;
}
const lighten = (h: string, a: number) => mix(h, 255, a);
const darken = (h: string, a: number) => mix(h, 0, a);
const isLight = (h: string) => {
  const [r, g, b] = hexToRgb(h);
  return 0.299 * r + 0.587 * g + 0.114 * b > 200;
};

// ---------- body language ----------
const BODY: Record<Mood, TargetAndTransition> = {
  idle: { y: [0, -4, 0], scaleY: [1, 1.025, 1], rotate: 0, transition: { duration: 2.6, repeat: Infinity, ease: "easeInOut" } },
  happy: { y: [0, -24, 0, -9, 0], scaleY: [1, 0.9, 1.06, 0.97, 1], rotate: 0, transition: { duration: 0.9, ease: "easeOut" } },
  sad: { y: [0, 5, 4], rotate: [0, -4, -3], scaleY: [1, 0.96, 0.97], transition: { duration: 0.8, ease: "easeOut" } },
  cheer: { y: [0, -40, 0, -14, 0], rotate: [0, -10, 10, -4, 0], scale: [1, 1.08, 0.95, 1.03, 1], transition: { duration: 1.1, ease: "easeOut" } },
  think: { rotate: [-4, 4, -4], y: 0, transition: { duration: 2.2, repeat: Infinity, ease: "easeInOut" } },
  wave: { y: [0, -3, 0], rotate: [0, 2, 0], transition: { duration: 1.4, repeat: Infinity, ease: "easeInOut" } },
};
const ARM_L: Record<Mood, TargetAndTransition> = {
  idle: { rotate: [0, 6, 0], transition: { duration: 2.6, repeat: Infinity } },
  happy: { rotate: [0, 60, 20], transition: { duration: 0.6 } },
  sad: { rotate: -10 },
  cheer: { rotate: [0, 140, 120], transition: { duration: 0.5 } },
  think: { rotate: 10 },
  wave: { rotate: 8 },
};
const ARM_R: Record<Mood, TargetAndTransition> = {
  idle: { rotate: [0, -6, 0], transition: { duration: 2.6, repeat: Infinity } },
  happy: { rotate: [0, -60, -20], transition: { duration: 0.6 } },
  sad: { rotate: 10 },
  cheer: { rotate: [0, -140, -120], transition: { duration: 0.5 } },
  think: { rotate: [-115, -125, -115], transition: { duration: 2.2, repeat: Infinity } },
  wave: { rotate: [-130, -100, -140, -100, -130], transition: { duration: 1.2, repeat: Infinity, ease: "easeInOut" } },
};
const MOUTH: Record<Mood, { d: string; open: boolean }> = {
  idle: { d: "M88 140 Q100 150 112 140", open: false },
  happy: { d: "M84 136 Q100 160 116 136 Z", open: true },
  sad: { d: "M88 149 Q100 139 112 149", open: false },
  cheer: { d: "M80 134 Q100 168 120 134 Z", open: true },
  think: { d: "M93 145 Q103 141 111 144", open: false },
  wave: { d: "M84 136 Q100 158 116 136 Z", open: true },
};
const BROWS: Record<Mood, [string, string]> = {
  idle: ["M66 86 Q78 80 90 85", "M110 85 Q122 80 134 86"],
  happy: ["M66 84 Q78 76 90 82", "M110 82 Q122 76 134 84"],
  sad: ["M66 82 Q78 88 90 92", "M110 92 Q122 88 134 82"],
  cheer: ["M66 80 Q78 72 90 79", "M110 79 Q122 72 134 80"],
  think: ["M66 88 Q78 85 90 88", "M110 80 Q122 74 134 82"],
  wave: ["M66 84 Q78 76 90 82", "M110 82 Q122 76 134 84"],
};

const origin = (x: string, y: string) => ({ transformBox: "fill-box" as const, originX: x, originY: y });

/** Polished, expressive mascot character (pure SVG, so it stays crisp at any size). */
type BuddyProps = {
  kind: MascotKind;
  color: string;
  accent?: string;
  accessory?: string;
  outfit?: Outfit;
  mood?: Mood;
  size?: number;
  look?: boolean;
  title?: string;
  /** big mascots: pick up, drop, spin and tap reactions (3D) */
  interactive?: boolean;
  /** a .glb/.gltf from the CMS that replaces the built-in 3D character */
  model?: string;
  /** per-mascot 3D settings from the CMS */
  motion3d?: Mascot3DSettings;
  /** force the 2D drawing (e.g. CMS preview of the fallback) */
  flat?: boolean;
};

/** The CMS's 3D settings for one mascot, as Buddy props. */
export function mascot3dProps(doc?: Partial<MascotDoc> | null): Pick<BuddyProps, "model" | "motion3d"> {
  if (!doc) return {};
  return {
    model: doc.model3d || undefined,
    motion3d: { motion: doc.motion3d === "calm" ? "calm" : "lively", drag: doc.drag3d !== "no", scale: doc.scale3d ? doc.scale3d / 100 : 1 },
  };
}

const STILL: Record<Mood, string> = { idle: "idle", happy: "happy", cheer: "happy", wave: "wave", think: "think", sad: "sad" };

/** A picture of the 3D character (made with scripts/mascot-stills), shown while 3D loads and on devices without it. */
function BuddyStill({ kind, mood = "idle", size = 120, title }: { kind: MascotKind; mood?: Mood; size?: number; title?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/mascots/${kind}-${STILL[mood]}.webp`} alt={title ?? ""} width={size} height={size} draggable={false} className="block h-auto max-w-full select-none object-contain" style={{ width: size, aspectRatio: "1 / 1" }} />
  );
}

/**
 * A mascot. A live 3D character (Three.js + GSAP, `three/mascot/`) when the site's 3D mascots are on and the device
 * can run them; otherwise — and while the 3D loads — a still picture of the same character. A child's own colours and
 * outfit can't be in a ready-made picture, so on devices without 3D those fall back to the recolourable drawing.
 */
export function Buddy(p: BuddyProps) {
  const s = useSettings();
  const level = useMotionLevel();
  const [phone, setPhone] = useState(false);
  const [saveData, setSaveData] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device facts are only known after hydration
    setPhone(window.matchMedia("(max-width: 639px)").matches);
    setSaveData(!!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  }, []);
  const on3d = !p.flat && s.mascot3d !== "off" && level === "full" && !saveData && !(phone && s.mascot3dPhones === "2d");
  const dressed = !!(p.outfit && Object.values(p.outfit).some(Boolean)) || (!!p.accessory && p.accessory !== "none");
  const plain = isStarter(p.kind, p.color, p.accent) && !dressed;
  const svg = plain ? <BuddyStill kind={p.kind} mood={p.mood} size={p.size} title={p.title} /> : <BuddySvg {...p} kind={p.kind === "parrot" ? "bird" : p.kind} />;
  if (!on3d) return svg;
  return (
    <Mascot3D
      kind={p.kind}
      color={p.color}
      accent={p.accent}
      accessory={p.accessory}
      outfit={p.outfit}
      mood={p.mood}
      size={p.size ?? 120}
      interactive={p.interactive && s.mascotDrag !== "no"}
      model={p.model}
      settings={{ quality: (s.mascot3dQuality as Mascot3DSettings["quality"]) || "auto", ...p.motion3d }}
      label={p.title}
      fallback={svg}
      hideFallback={!plain}
    />
  );
}

function BuddySvg({
  kind,
  color,
  accent,
  accessory = "none",
  outfit,
  mood = "idle",
  size = 120,
  look = true,
  title,
}: BuddyProps) {
  const uid = useId().replace(/:/g, "");
  const level = useMotionLevel();
  // reduced motion and "off": the mascot holds its pose (moods still change its face)
  const still = level !== "full";
  const svgRef = useRef<SVGSVGElement>(null);
  const px = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });
  const py = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });

  useEffect(() => {
    if (!look || still) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = svgRef.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.45);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 300);
        px.set((dx / d) * 4.5 * k);
        py.set((dy / d) * 4 * k);
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, [look, still, px, py]);

  const base = color || "#F59E0B";
  const acc = accent || lighten(base, 0.55);
  const line = darken(base, isLight(base) ? 0.32 : 0.42);
  const mane = darken(base, 0.28);
  const m = MOUTH[mood];
  const [bl, br] = BROWS[mood];
  const anim = (a: TargetAndTransition) => (still ? undefined : a);

  const ears = (() => {
    switch (kind) {
      case "lion":
        return (
          <g>
            {Array.from({ length: 16 }).map((_, i) => {
              const a = (i / 16) * Math.PI * 2;
              return <circle key={i} cx={100 + Math.cos(a) * 60} cy={108 + Math.sin(a) * 58} r="22" fill={mane} stroke={darken(mane, 0.25)} strokeWidth="3" />;
            })}
            <circle cx="62" cy="62" r="15" fill={base} stroke={line} strokeWidth="3" />
            <circle cx="138" cy="62" r="15" fill={base} stroke={line} strokeWidth="3" />
            <circle cx="62" cy="62" r="7" fill={acc} />
            <circle cx="138" cy="62" r="7" fill={acc} />
          </g>
        );
      case "bear":
        return (
          <g>
            <circle cx="56" cy="62" r="20" fill={base} stroke={line} strokeWidth="3" />
            <circle cx="144" cy="62" r="20" fill={base} stroke={line} strokeWidth="3" />
            <circle cx="56" cy="62" r="10" fill={acc} />
            <circle cx="144" cy="62" r="10" fill={acc} />
          </g>
        );
      case "fox":
        return (
          <g>
            <path d="M178 178 C214 160 206 108 176 104 C188 132 170 150 150 160 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M190 112 C200 124 198 140 188 150 C190 134 186 122 176 112 Z" fill="#fff" />
            <path d="M50 78 L52 26 L92 58 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M150 78 L148 26 L108 58 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M58 66 L59 40 L80 58 Z" fill={acc} />
            <path d="M142 66 L141 40 L120 58 Z" fill={acc} />
          </g>
        );
      case "owl":
        return (
          <g>
            <path d="M52 76 L56 36 L84 60 Z" fill={darken(base, 0.1)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M148 76 L144 36 L116 60 Z" fill={darken(base, 0.1)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
          </g>
        );
      case "lamb":
        return (
          <g>
            <ellipse cx="40" cy="104" rx="22" ry="11" transform="rotate(-28 40 104)" fill={acc} stroke={line} strokeWidth="3" />
            <ellipse cx="160" cy="104" rx="22" ry="11" transform="rotate(28 160 104)" fill={acc} stroke={line} strokeWidth="3" />
          </g>
        );
      case "dove":
        return (
          <g>
            <path d="M92 52 C92 34 104 30 110 40 C104 40 100 46 100 54 Z" fill={lighten(base, 0.2)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M160 168 L192 186 L186 160 Z" fill={darken(base, 0.06)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
          </g>
        );
      case "bird":
        // crest of three feathers and a fanned tail
        return (
          <g>
            <path d="M156 160 L200 150 L194 166 L204 176 L188 184 L158 176 Z" fill={darken(base, 0.18)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M96 48 C90 26 96 14 104 10 C102 24 106 36 108 46 Z" fill={darken(base, 0.15)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M104 48 C108 30 120 22 130 22 C122 32 116 40 112 50 Z" fill={darken(base, 0.08)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M94 50 C84 34 72 30 64 32 C74 38 80 46 86 54 Z" fill={darken(base, 0.08)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
          </g>
        );
      case "whale":
        // tail fluke rising behind
        return (
          <motion.g animate={anim({ rotate: [0, 8, 0] })} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }} style={origin("10%", "90%")}>
            <path d="M150 168 C172 160 180 138 178 118 C188 124 200 118 206 104 C204 128 194 142 182 150 C184 166 174 178 158 182 Z" fill={darken(base, 0.1)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
          </motion.g>
        );
      case "fish":
        // tail fin and dorsal fin
        return (
          <g>
            <motion.path d="M158 128 L206 96 C198 120 198 140 206 164 Z" fill={darken(base, 0.12)} stroke={line} strokeWidth="3" strokeLinejoin="round" animate={anim({ rotate: [0, -10, 0, 10, 0] })} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} style={origin("0%", "50%")} />
            <path d="M74 50 C90 18 122 14 140 30 C124 34 112 42 106 52 Z" fill={acc} stroke={line} strokeWidth="3" strokeLinejoin="round" />
          </g>
        );
      case "bee":
        // see-through wings that buzz
        return (
          <motion.g animate={anim({ scaleY: [1, 0.75, 1] })} transition={{ duration: 0.18, repeat: Infinity }} style={origin("50%", "100%")}>
            <ellipse cx="62" cy="70" rx="30" ry="20" transform="rotate(-30 62 70)" fill="#E0F2FE" fillOpacity=".75" stroke={line} strokeWidth="2.5" />
            <ellipse cx="138" cy="70" rx="30" ry="20" transform="rotate(30 138 70)" fill="#E0F2FE" fillOpacity=".75" stroke={line} strokeWidth="2.5" />
          </motion.g>
        );
      case "turtle":
        // shell behind the body
        return (
          <g>
            <ellipse cx="100" cy="132" rx="82" ry="70" fill={darken(acc, 0.35)} stroke={line} strokeWidth="3.5" />
            {[[100, 86], [62, 118], [138, 118], [72, 164], [128, 164]].map(([x, y], i) => (
              <path key={i} d={`M${x - 14} ${y} l7 -12 h14 l7 12 l-7 12 h-14 Z`} fill={darken(acc, 0.18)} stroke={darken(acc, 0.5)} strokeWidth="2" />
            ))}
          </g>
        );
      case "giraffe":
        // ossicones (little horns with round tips) and sideways ears
        return (
          <g>
            <path d="M82 50 L78 18" stroke={darken(base, 0.35)} strokeWidth="7" strokeLinecap="round" />
            <path d="M118 50 L122 18" stroke={darken(base, 0.35)} strokeWidth="7" strokeLinecap="round" />
            <circle cx="78" cy="15" r="8" fill={darken(base, 0.45)} stroke={line} strokeWidth="2.5" />
            <circle cx="122" cy="15" r="8" fill={darken(base, 0.45)} stroke={line} strokeWidth="2.5" />
            <motion.g animate={anim({ rotate: [0, -10, 0] })} transition={{ duration: 3.2, repeat: Infinity }} style={origin("100%", "50%")}>
              <ellipse cx="38" cy="72" rx="20" ry="9" transform="rotate(-20 38 72)" fill={base} stroke={line} strokeWidth="3" />
              <ellipse cx="38" cy="72" rx="11" ry="4.5" transform="rotate(-20 38 72)" fill={acc} />
            </motion.g>
            <motion.g animate={anim({ rotate: [0, 10, 0] })} transition={{ duration: 3.2, repeat: Infinity, delay: 0.3 }} style={origin("0%", "50%")}>
              <ellipse cx="162" cy="72" rx="20" ry="9" transform="rotate(20 162 72)" fill={base} stroke={line} strokeWidth="3" />
              <ellipse cx="162" cy="72" rx="11" ry="4.5" transform="rotate(20 162 72)" fill={acc} />
            </motion.g>
          </g>
        );
      case "kangaroo":
        // tall pointed ears and a big tail behind
        return (
          <g>
            <motion.path d="M150 174 C184 174 202 186 206 200 C190 198 172 194 150 192 Z" fill={darken(base, 0.08)} stroke={line} strokeWidth="3" strokeLinejoin="round" animate={anim({ rotate: [0, 4, 0] })} transition={{ duration: 2, repeat: Infinity }} style={origin("0%", "50%")} />
            <path d="M64 70 C52 40 56 12 66 6 C78 18 84 46 86 62 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M136 70 C148 40 144 12 134 6 C122 18 116 46 114 62 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M68 60 C62 40 64 22 68 16 C74 28 78 44 78 56 Z" fill={acc} />
            <path d="M132 60 C138 40 136 22 132 16 C126 28 122 44 122 56 Z" fill={acc} />
          </g>
        );
      case "monkey":
        // big round ears and a curly tail
        return (
          <g>
            <motion.path d="M160 176 C196 184 204 150 186 140 C172 132 162 148 176 154" fill="none" stroke={darken(base, 0.1)} strokeWidth="9" strokeLinecap="round" animate={anim({ rotate: [0, 8, 0] })} transition={{ duration: 2.4, repeat: Infinity }} style={origin("0%", "100%")} />
            <circle cx="36" cy="110" r="20" fill={base} stroke={line} strokeWidth="3" />
            <circle cx="164" cy="110" r="20" fill={base} stroke={line} strokeWidth="3" />
            <circle cx="38" cy="110" r="11" fill={acc} />
            <circle cx="162" cy="110" r="11" fill={acc} />
          </g>
        );
      case "zebra":
        // pointed ears
        return (
          <g>
            <path d="M58 72 L56 30 L88 56 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M142 72 L144 30 L112 56 Z" fill={base} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M63 62 L62 42 L78 56 Z" fill={darken(base, 0.75)} opacity=".7" />
            <path d="M137 62 L138 42 L122 56 Z" fill={darken(base, 0.75)} opacity=".7" />
          </g>
        );
      case "crocodile":
        // a long tail swishing behind
        return (
          <motion.path d="M150 168 C178 166 198 176 206 194 C190 190 172 190 154 188 Z" fill={darken(base, 0.1)} stroke={line} strokeWidth="3" strokeLinejoin="round" animate={anim({ rotate: [0, 6, 0, -4, 0] })} transition={{ duration: 3, repeat: Infinity }} style={origin("0%", "50%")} />
        );
      case "crow":
        // feather tuft and a fanned tail
        return (
          <g>
            <path d="M156 162 L198 156 L194 172 L200 184 L184 188 L158 178 Z" fill={darken(base, 0.25)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
            <path d="M94 48 C92 30 100 20 108 18 C104 30 106 40 108 48 Z" fill={darken(base, 0.15)} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M102 48 C108 34 118 30 124 32 C116 38 112 44 110 50 Z" fill={darken(base, 0.1)} stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        );
      case "bunny":
        return (
          <g>
            <motion.g animate={anim({ rotate: [0, -6, 0] })} transition={{ duration: 3, repeat: Infinity }} style={origin("50%", "100%")}>
              <ellipse cx="78" cy="30" rx="14" ry="38" fill={base} stroke={line} strokeWidth="3" />
              <ellipse cx="78" cy="32" rx="7" ry="28" fill={acc} />
            </motion.g>
            <motion.g animate={anim({ rotate: [0, 8, 0] })} transition={{ duration: 3, repeat: Infinity, delay: 0.4 }} style={origin("50%", "100%")}>
              <ellipse cx="122" cy="30" rx="14" ry="38" fill={base} stroke={line} strokeWidth="3" />
              <ellipse cx="122" cy="32" rx="7" ry="28" fill={acc} />
            </motion.g>
          </g>
        );
    }
  })();

  // pieces drawn on top of the body
  const markings = (() => {
    switch (kind) {
      case "bee":
        return (
          <g clipPath={`url(#c-${uid})`}>
            {[46, 148, 176].map((y) => <rect key={y} x="20" y={y} width="160" height="16" fill={darken(base, 0.75)} opacity=".88" />)}
          </g>
        );
      case "fish":
        return (
          <g fill="none" stroke={darken(base, 0.22)} strokeWidth="2.5" strokeLinecap="round" opacity=".7">
            {[[58, 150], [74, 166], [128, 150], [142, 166], [100, 182]].map(([x, y], i) => <path key={i} d={`M${x - 8} ${y} q8 9 16 0`} />)}
          </g>
        );
      case "giraffe":
        return (
          <g clipPath={`url(#c-${uid})`} fill={darken(base, 0.32)} opacity=".75">
            {[[58, 84, 11], [146, 92, 12], [46, 150, 13], [154, 156, 11], [70, 182, 9], [132, 186, 10], [100, 62, 8]].map(([x, y, r], i) => (
              <path key={i} d={`M${x - r} ${y} q${r * 0.4} ${-r} ${r} ${-r * 0.9} q${r * 1.1} ${r * 0.2} ${r} ${r * 1.1} q${-r * 0.3} ${r} ${-r * 1.1} ${r * 0.8} q${-r * 0.9} ${-r * 0.2} ${-r * 0.9} ${-r} Z`} />
            ))}
          </g>
        );
      case "zebra":
        return (
          <g clipPath={`url(#c-${uid})`} fill="none" stroke={darken(base, 0.82)} strokeWidth="7" strokeLinecap="round" opacity=".85">
            {[60, 78].map((y) => <path key={y} d={`M80 ${y} q20 -8 40 0`} />)}
            {[96, 120, 146, 172].map((y, i) => (
              <g key={y}>
                <path d={`M26 ${y} q14 ${6 + i} 24 ${14 + i}`} />
                <path d={`M174 ${y} q-14 ${6 + i} -24 ${14 + i}`} />
              </g>
            ))}
          </g>
        );
      case "crocodile":
        return (
          <g fill={darken(base, 0.18)} opacity=".7" clipPath={`url(#c-${uid})`}>
            {[[52, 96], [148, 96], [42, 130], [158, 130], [52, 168], [148, 168]].map(([x, y], i) => <rect key={i} x={x - 7} y={y - 5} width="14" height="10" rx="4" />)}
          </g>
        );
      case "kangaroo":
        // a pouch with a little joey peeking out
        return (
          <g>
            <path d="M74 166 q26 20 52 0" fill="none" stroke={darken(acc, 0.3)} strokeWidth="3" strokeLinecap="round" />
            <motion.g animate={anim({ y: [2, -3, 2] })} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}>
              <path d="M92 160 l-3 -12 l7 8 Z M108 160 l3 -12 l-7 8 Z" fill={base} stroke={line} strokeWidth="1.5" strokeLinejoin="round" />
              <circle cx="100" cy="164" r="10" fill={base} stroke={line} strokeWidth="2" />
              <circle cx="96.5" cy="163" r="1.8" fill="#0B1530" />
              <circle cx="103.5" cy="163" r="1.8" fill="#0B1530" />
              <ellipse cx="100" cy="167.5" rx="2" ry="1.4" fill="#3B2316" />
            </motion.g>
            <path d="M74 166 q26 20 52 0 v8 q-26 16 -52 0 Z" fill={acc} />
          </g>
        );
      case "whale":
        return (
          <g fill="none" stroke={darken(acc, 0.25)} strokeWidth="2.5" strokeLinecap="round">
            {[150, 160, 170, 180].map((y) => <path key={y} d={`M76 ${y} q24 6 48 0`} />)}
          </g>
        );
      default:
        return null;
    }
  })();

  // top-of-head extras that move on their own
  const crown = (() => {
    if (kind === "bee")
      return (
        <g stroke={line} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M86 46 C80 28 70 20 62 18" />
          <path d="M114 46 C120 28 130 20 138 18" />
          <circle cx="60" cy="17" r="6" fill={darken(base, 0.75)} />
          <circle cx="140" cy="17" r="6" fill={darken(base, 0.75)} />
        </g>
      );
    if (kind === "zebra")
      return (
        <motion.g animate={anim({ rotate: [0, -3, 0, 3, 0] })} transition={{ duration: 2.8, repeat: Infinity }} style={origin("50%", "100%")}>
          {[76, 86, 96, 106, 116, 126].map((x, i) => (
            <path key={x} d={`M${x - 6} ${48 - (i === 2 || i === 3 ? 2 : 0)} L${x} ${30 - (i === 2 || i === 3 ? 6 : 0)} L${x + 6} ${48 - (i === 2 || i === 3 ? 2 : 0)} Z`} fill={i % 2 ? darken(base, 0.82) : lighten(base, 0.3)} stroke={darken(base, 0.82)} strokeWidth="2" strokeLinejoin="round" />
          ))}
        </motion.g>
      );
    if (kind === "crocodile")
      return (
        <g fill={darken(base, 0.2)} stroke={line} strokeWidth="2.5" strokeLinejoin="round">
          {[72, 88, 104, 120].map((x) => <path key={x} d={`M${x - 7} 50 L${x + 1} 38 L${x + 9} 50 Z`} transform={`translate(${x === 72 ? 2 : x === 120 ? -2 : 0} ${x === 72 || x === 120 ? 4 : 0})`} />)}
        </g>
      );
    if (kind === "monkey")
      return <path d="M88 46 C92 36 100 34 104 40 C100 38 96 42 98 48" fill="none" stroke={darken(base, 0.3)} strokeWidth="4" strokeLinecap="round" />;
    if (kind === "whale")
      return (
        <motion.g animate={anim({ y: [6, -4, 6], opacity: [0.4, 1, 0.4] })} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}>
          <path d="M100 42 C100 26 92 18 84 14 M100 42 C100 26 108 18 116 14 M100 42 L100 12" fill="none" stroke="#7DD3FC" strokeWidth="5" strokeLinecap="round" />
          <circle cx="82" cy="12" r="5" fill="#BAE6FD" /><circle cx="118" cy="12" r="5" fill="#BAE6FD" /><circle cx="100" cy="8" r="5" fill="#BAE6FD" />
        </motion.g>
      );
    if (kind === "fish")
      return (
        <motion.g animate={anim({ y: [0, -40], opacity: [0, 1, 0] })} transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}>
          <circle cx="160" cy="70" r="6" fill="none" stroke="#7DD3FC" strokeWidth="2.5" />
          <circle cx="170" cy="52" r="4" fill="none" stroke="#7DD3FC" strokeWidth="2.5" />
        </motion.g>
      );
    return null;
  })();

  const topper = kind === "lamb" ? (
    <g>
      {[52, 70, 88, 106, 124, 142].map((x, i) => (
        <circle key={x} cx={x + 3} cy={i % 2 ? 58 : 64} r="17" fill={lighten(base, 0.35)} stroke={line} strokeWidth="3" />
      ))}
      {[62, 84, 106, 128].map((x) => (
        <circle key={x} cx={x + 4} cy="46" r="14" fill={lighten(base, 0.45)} stroke={line} strokeWidth="3" />
      ))}
    </g>
  ) : null;

  const armShape = (side: "l" | "r") => {
    const wing = kind === "owl" || kind === "dove" || kind === "bird" || kind === "crow";
    if (SWIM.includes(kind) || kind === "turtle")
      return <path d={side === "l" ? "M44 132 C22 136 14 156 22 168 C34 170 46 156 52 140 Z" : "M156 132 C178 136 186 156 178 168 C166 170 154 156 148 140 Z"} fill={kind === "turtle" ? base : darken(base, 0.1)} stroke={line} strokeWidth="3" strokeLinejoin="round" />;
    return wing ? (
      <path d={side === "l" ? "M46 112 C22 124 22 156 40 170 C46 152 52 134 52 120 Z" : "M154 112 C178 124 178 156 160 170 C154 152 148 134 148 120 Z"} fill={darken(base, 0.08)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
    ) : (
      <path d={side === "l" ? "M44 124 C30 128 24 150 30 164 C34 172 46 170 48 160 C50 150 52 136 50 126 Z" : "M156 124 C170 128 176 150 170 164 C166 172 154 170 152 160 C150 150 148 136 150 126 Z"} fill={darken(base, 0.04)} stroke={line} strokeWidth="3" strokeLinejoin="round" />
    );
  };

  const accessoryArt = (() => {
    switch (accessory) {
      case "crown":
        return <path d="M72 46 L76 20 L90 36 L100 16 L110 36 L124 20 L128 46 Z" fill="#FACC15" stroke="#A16207" strokeWidth="3" strokeLinejoin="round" />;
      case "cap":
        return (
          <g>
            <path d="M62 56 C64 26 136 26 138 56 Z" fill="#2563EB" stroke="#1E3A8A" strokeWidth="3" />
            <path d="M126 54 L168 58 C166 64 140 64 126 60 Z" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="100" cy="28" r="5" fill="#1E3A8A" />
          </g>
        );
      case "bow":
        return (
          <g>
            <path d="M120 44 L102 32 L104 58 Z M120 44 L140 30 L138 58 Z" fill="#F472B6" stroke="#BE185D" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="120" cy="44" r="7" fill="#EC4899" stroke="#BE185D" strokeWidth="3" />
          </g>
        );
      case "star":
        return <path d="M100 8 L108 26 L128 28 L113 40 L118 60 L100 49 L82 60 L87 40 L72 28 L92 26 Z" fill="#FDE047" stroke="#CA8A04" strokeWidth="3" strokeLinejoin="round" />;
      case "halo":
        return <ellipse cx="100" cy="24" rx="34" ry="9" fill="none" stroke="#FACC15" strokeWidth="6" />;
      default:
        return null;
    }
  })();

  return (
    <svg ref={svgRef} viewBox="-10 -10 220 230" width={size} height={size * 1.045} role="img" aria-label={title ?? `${kind} mascot`} className="overflow-visible">
      <defs>
        <radialGradient id={`b-${uid}`} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor={lighten(base, 0.38)} />
          <stop offset="0.55" stopColor={base} />
          <stop offset="1" stopColor={darken(base, 0.16)} />
        </radialGradient>
        <clipPath id={`c-${uid}`}><path d="M100 42 C150 42 166 88 166 128 C166 172 138 196 100 196 C62 196 34 172 34 128 C34 88 50 42 100 42 Z" /></clipPath>
        <radialGradient id={`s-${uid}`}>
          <stop offset="0" stopColor="#0B1530" stopOpacity=".28" />
          <stop offset="1" stopColor="#0B1530" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* ground shadow */}
      <motion.ellipse cx="100" cy="204" rx="58" ry="9" fill={`url(#s-${uid})`} animate={anim(mood === "cheer" || mood === "happy" ? { scaleX: [1, 0.7, 1] } : { scaleX: 1 })} style={origin("50%", "50%")} />
      <motion.g key={mood} animate={anim(BODY[mood])} style={origin("50%", "100%")}>
        {ears}
        {/* feet */}
        {SWIM.includes(kind) ? null : kind === "bird" || kind === "crow" ? (
          <g stroke={kind === "crow" ? "#475569" : "#F59E0B"} strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M84 190 v14 M78 206 l6 -2 l6 2" /><path d="M116 190 v14 M110 206 l6 -2 l6 2" />
          </g>
        ) : (
          <>
            <ellipse cx="76" cy="192" rx="18" ry="10" fill={darken(base, 0.12)} stroke={line} strokeWidth="3" />
            <ellipse cx="124" cy="192" rx="18" ry="10" fill={darken(base, 0.12)} stroke={line} strokeWidth="3" />
          </>
        )}
        {/* body */}
        <path d="M100 42 C150 42 166 88 166 128 C166 172 138 196 100 196 C62 196 34 172 34 128 C34 88 50 42 100 42 Z" fill={`url(#b-${uid})`} stroke={line} strokeWidth="3.5" />
        {topper}
        {crown}
        {/* belly */}
        {kind === "owl" ? (
          <g fill="none" stroke={darken(acc, 0.25)} strokeWidth="3" strokeLinecap="round">
            <ellipse cx="100" cy="160" rx="34" ry="28" fill={acc} stroke="none" />
            {[150, 162, 174].map((y) => (
              <path key={y} d={`M82 ${y} q6 6 12 0 q6 6 12 0 q6 6 12 0`} />
            ))}
          </g>
        ) : (
          <ellipse cx="100" cy="162" rx="34" ry="27" fill={acc} opacity={kind === "lamb" ? 0.9 : 0.85} />
        )}
        {markings}
        {/* muzzle */}
        {kind === "bear" || kind === "fox" || kind === "lion" || kind === "kangaroo" ? <ellipse cx="100" cy="138" rx="24" ry="17" fill={kind === "fox" ? "#fff" : acc} /> : null}
        {kind === "monkey" ? (
          // heart-shaped face around the eyes and muzzle
          <path d="M100 96 C88 80 52 82 54 112 C55 130 70 150 100 154 C130 150 145 130 146 112 C148 82 112 80 100 96 Z" fill={acc} />
        ) : null}
        {kind === "giraffe" || kind === "zebra" ? <ellipse cx="100" cy="140" rx="30" ry="20" fill={kind === "zebra" ? darken(base, 0.55) : lighten(acc, 0.1)} opacity={kind === "zebra" ? 0.9 : 1} /> : null}
        {kind === "crocodile" ? (
          <g>
            <ellipse cx="100" cy="140" rx="40" ry="20" fill={lighten(base, 0.18)} stroke={line} strokeWidth="2.5" />
            <circle cx="90" cy="128" r="2.6" fill={darken(base, 0.6)} />
            <circle cx="110" cy="128" r="2.6" fill={darken(base, 0.6)} />
            {/* friendly little teeth along the grin */}
            {[80, 90, 110, 120].map((x) => <path key={x} d={`M${x - 3} ${x < 100 ? 147 : 147} l3 5 l3 -5 Z`} fill="#fff" stroke={line} strokeWidth="1" />)}
          </g>
        ) : null}
        {/* arms */}
        <motion.g animate={anim(ARM_L[mood])} style={origin("70%", "8%")}>{armShape("l")}</motion.g>
        <motion.g animate={anim(ARM_R[mood])} style={origin("30%", "8%")}>
          {armShape("r")}
          {outfit?.hand ? <text x="170" y="176" textAnchor="middle" fontSize="38" style={{ fontFamily: EMOJI_FONT }}>{outfit.hand}</text> : null}
        </motion.g>
        {/* eyes */}
        {kind === "owl" ? (
          <g>
            <circle cx="78" cy="108" r="22" fill={lighten(acc, 0.4)} stroke={line} strokeWidth="3" />
            <circle cx="122" cy="108" r="22" fill={lighten(acc, 0.4)} stroke={line} strokeWidth="3" />
          </g>
        ) : null}
        <motion.g animate={still ? undefined : { scaleY: [1, 1, 0.08, 1] }} transition={{ duration: 4.2, times: [0, 0.93, 0.965, 1], repeat: Infinity, repeatDelay: 0.6 }} style={origin("50%", "50%")}>
          {[78, 122].map((cx) => (
            <g key={cx}>
              <ellipse cx={cx} cy="108" rx="14" ry={mood === "sad" ? 13 : 16} fill="#fff" stroke={line} strokeWidth="2.5" />
              <motion.g style={{ x: px, y: py }}>
                <circle cx={cx} cy="110" r="9" fill="#0B1530" />
                <circle cx={cx + 3} cy="106" r="3.4" fill="#fff" />
                <circle cx={cx - 3} cy="113" r="1.6" fill="#fff" opacity=".8" />
              </motion.g>
            </g>
          ))}
        </motion.g>
        {/* brows */}
        <g stroke={darken(line, 0.2)} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d={bl} style={{ transition: "d .25s ease" }} />
          <path d={br} style={{ transition: "d .25s ease" }} />
        </g>
        {/* nose / beak */}
        {BEAKED.includes(kind) ? (
          <path d="M92 124 L108 124 L100 138 Z" fill={kind === "crow" ? "#64748B" : "#F59E0B"} stroke={kind === "crow" ? "#334155" : "#B45309"} strokeWidth="2.5" strokeLinejoin="round" />
        ) : kind === "giraffe" || kind === "zebra" ? (
          <g fill={kind === "zebra" ? "#0B1530" : "#3B2316"}>
            <ellipse cx="91" cy="132" rx="3.2" ry="4" />
            <ellipse cx="109" cy="132" rx="3.2" ry="4" />
          </g>
        ) : kind === "crocodile" ? null : (
          <ellipse cx="100" cy="128" rx={kind === "lamb" ? 6 : 8} ry={kind === "lamb" ? 4 : 6} fill="#3B2316" />
        )}
        {/* cheeks */}
        <ellipse cx="62" cy="132" rx="10" ry="6" fill="#FB7185" opacity={mood === "sad" ? 0.2 : 0.45} />
        <ellipse cx="138" cy="132" rx="10" ry="6" fill="#FB7185" opacity={mood === "sad" ? 0.2 : 0.45} />
        {/* mouth */}
        {BEAKED.includes(kind) ? null : m.open ? (
          <g>
            <path d={m.d} fill="#5B1A1A" stroke="#3B0F0F" strokeWidth="2.5" strokeLinejoin="round" />
            <ellipse cx="100" cy={mood === "cheer" ? 152 : 148} rx="8" ry="4.5" fill="#FB7185" />
          </g>
        ) : (
          <path d={m.d} fill="none" stroke="#3B0F0F" strokeWidth="3.5" strokeLinecap="round" />
        )}
        {accessoryArt}
        {/* emoji outfit (chosen with the device's own emoji keyboard) */}
        {outfit?.face ? <text x="100" y="124" textAnchor="middle" fontSize="50" style={{ fontFamily: EMOJI_FONT }}>{outfit.face}</text> : null}
        {outfit?.neck ? <text x="100" y="186" textAnchor="middle" fontSize="32" style={{ fontFamily: EMOJI_FONT }}>{outfit.neck}</text> : null}
        {outfit?.hat ? <text x="100" y="52" textAnchor="middle" fontSize="58" style={{ fontFamily: EMOJI_FONT }}>{outfit.hat}</text> : null}
        {/* mood extras */}
        {mood === "sad" && !still ? (
          <motion.path d="M134 118 q5 9 0 12 q-5 -3 0 -12 Z" fill="#60A5FA" initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 26], opacity: [0, 1, 0] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.6 }} />
        ) : null}
        {mood === "think" ? (
          <motion.g initial={{ opacity: 0, y: 6 }} animate={still ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -4, 0] }} transition={still ? { duration: 0.3 } : { duration: 1.6, repeat: Infinity }}>
            <circle cx="170" cy="40" r="16" fill="#fff" stroke={line} strokeWidth="2.5" />
            <text x="170" y="47" textAnchor="middle" fontSize="20" fontWeight="900" fill="#2563EB">?</text>
            <circle cx="150" cy="64" r="5" fill="#fff" stroke={line} strokeWidth="2" />
          </motion.g>
        ) : null}
      </motion.g>
      {mood === "cheer" && !still ? (
        <g>
          {Array.from({ length: 10 }).map((_, i) => {
            const a = (i / 10) * Math.PI * 2;
            const colors = ["#FACC15", "#22C55E", "#3B82F6", "#F472B6", "#FB923C"];
            return (
              <motion.rect
                key={i}
                x="96"
                y="80"
                width="8"
                height="8"
                rx="2"
                fill={colors[i % colors.length]}
                initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
                animate={{ x: Math.cos(a) * 110, y: Math.sin(a) * 90 - 20, opacity: 0, rotate: 360 }}
                transition={{ duration: 1.1, ease: "easeOut", delay: 0.15 }}
              />
            );
          })}
        </g>
      ) : null}
    </svg>
  );
}

/** Finds the CMS mascot (for colours, uploaded artwork and catchphrase) by emoji/kind. */
export function useMascotDoc(emoji?: string, kind?: MascotKind): MascotDoc | undefined {
  const all = useContent("mascots");
  return all?.find((m) => (kind && m.kind === kind) || (emoji && m.emoji === emoji));
}

const IMG_KEY: Record<Mood, keyof MascotDoc> = { idle: "imageIdle", happy: "imageHappy", sad: "imageSad", cheer: "imageCheer", think: "imageThink", wave: "imageHappy" };

/** which picture of a Children's Service mascot goes with each mood */
const CREW_MOOD: Record<Mood, CrewPose> = { idle: "main", happy: "happy", sad: "surprised", cheer: "jumping", think: "thinking", wave: "waving" };

/** The player's mascot with mood reactions and an optional speech bubble. */
export function Mascot({
  emoji,
  kind,
  color,
  accent,
  accessory = "none",
  outfit,
  mood = "idle",
  say,
  size = 96,
  className,
  bubbleClassName,
  interactive,
  crew,
}: {
  /** one of the 12 Children's Service mascots: shown instead of the emoji's 3D mascot */
  crew?: string;
  /** pick up / drop / spin (3D) */
  interactive?: boolean;
  emoji?: string;
  kind?: MascotKind;
  color: string;
  /** belly / detail colour chosen by the child (falls back to the mascot's own) */
  accent?: string;
  accessory?: string;
  outfit?: Outfit;
  mood?: Mood;
  say?: string;
  size?: number;
  className?: string;
  bubbleClassName?: string;
}) {
  const doc = useMascotDoc(emoji, kind);
  const k: MascotKind = kind ?? doc?.kind ?? EMOJI_KIND[emoji ?? ""] ?? "lion";
  const img = (doc?.[IMG_KEY[mood]] as string) || (mood !== "idle" ? "" : "") || "";
  const fallbackImg = doc?.imageIdle || "";
  const level = useMotionLevel();
  return (
    <div className={cn("flex items-end gap-2", className)}>
      {isCrew(crew) ? (
        <motion.div key={mood} animate={level !== "full" ? undefined : BODY[mood]} style={{ height: size * 1.15, transformOrigin: "50% 100%" }} className="shrink-0">
          <PresbyMascot id={crew} pose={CREW_MOOD[mood]} size={size * 1.15} eager />
        </motion.div>
      ) : img || fallbackImg ? (
        <motion.div key={mood} animate={level !== "full" ? undefined : BODY[mood]} style={{ width: size, height: size, transformOrigin: "50% 100%" }} className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img || fallbackImg} alt={doc?.name ?? "mascot"} className="h-full w-full object-contain" />
        </motion.div>
      ) : (
        <div className="shrink-0" style={{ width: size }}>
          <Buddy kind={k} color={color || doc?.color || "#F59E0B"} accent={accent || doc?.accent} accessory={accessory} outfit={outfit} mood={mood} size={size} title={doc?.name} interactive={interactive} {...mascot3dProps(doc)} />
        </div>
      )}
      <AnimatePresence mode="wait">
        {say ? (
          <motion.div
            key={say}
            initial={{ opacity: 0, scale: 0.8, x: -6 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0 }}
            className={cn("relative mb-6 min-w-0 max-w-[min(280px,calc(100vw-9rem))] rounded-2xl border-2 border-ink/10 bg-white px-4 py-2.5 text-sm font-bold text-ink shadow-[0_4px_0_rgba(11,21,48,.06)]", bubbleClassName)}
            role="status"
          >
            {say}
            <span className="absolute -left-2 bottom-3 h-3.5 w-3.5 rotate-45 border-b-2 border-l-2 border-ink/10 bg-white" />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
