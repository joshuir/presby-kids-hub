"use client";

import { deviceWantsLessMotion } from "@/components/motion/MotionDirector";
import { useRef } from "react";
import gsap from "gsap";
import { cn } from "@/lib/cn";

export const STICKERS = ["dove", "heart", "star", "rainbow", "sun", "crest", "image"] as const;
export type StickerKind = (typeof STICKERS)[number];

const shadow = "drop-shadow-[0_10px_16px_rgba(11,21,48,.22)]";

/** Hand-drawn, child-friendly sticker shapes in the site's colours. */
export function StickerArt({ kind, image, alt = "", className }: { kind: string; image?: string; alt?: string; className?: string }) {
  const svg = (children: React.ReactNode, vb = "0 0 100 100") => (
    <svg viewBox={vb} aria-hidden className={cn(shadow, className)}>{children}</svg>
  );
  switch (kind) {
    case "heart":
      return svg(<path d="M50 90 C8 62 4 32 23 19 C38 9 48 19 50 28 C52 19 62 9 77 19 C96 32 92 62 50 90 Z" fill="var(--color-coral)" stroke="#fff" strokeWidth="5" />);
    case "star":
      return svg(<path d="M50 5 L62 36 L96 37 L69 58 L79 93 L50 73 L21 93 L31 58 L4 37 L38 36 Z" fill="var(--color-sun)" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />);
    case "rainbow":
      return svg(
        <g fill="none" strokeLinecap="round" strokeWidth="9">
          <path d="M12 74 A38 38 0 0 1 88 74" stroke="var(--color-coral)" />
          <path d="M23 74 A27 27 0 0 1 77 74" stroke="var(--color-sun)" />
          <path d="M34 74 A16 16 0 0 1 66 74" stroke="var(--color-mint)" />
          <circle cx="16" cy="78" r="10" fill="#fff" stroke="none" /><circle cx="84" cy="78" r="10" fill="#fff" stroke="none" />
        </g>,
      );
    case "sun":
      return svg(
        <>
          <g fill="var(--color-sun)">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M50 2 L56 22 L44 22 Z" transform={`rotate(${i * 30} 50 50)`} />)}</g>
          <circle cx="50" cy="50" r="27" fill="var(--color-sun)" stroke="#fff" strokeWidth="4" />
          <circle cx="41" cy="46" r="3.2" fill="#0B1530" /><circle cx="59" cy="46" r="3.2" fill="#0B1530" />
          <path d="M40 57 Q50 66 60 57" stroke="#0B1530" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        </>,
      );
    case "crest":
    case "image":
      return (
        <span className={cn("grid aspect-square place-items-center overflow-hidden rounded-full bg-white ring-4 ring-sun/60", shadow, className)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image || "/brand/logo.png"} alt={alt} draggable={false} className={kind === "crest" ? "h-[72%] w-auto" : "h-full w-full object-cover"} />
        </span>
      );
    default: // dove with an olive branch
      return svg(
        <>
          <circle cx="50" cy="50" r="47" fill="var(--color-blueBrand-100, #DBEAFE)" stroke="#fff" strokeWidth="4" />
          <g stroke="#0B1530" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
            <path d="M18 60 L33 52 L33 68 Z" fill="#fff" />
            <ellipse cx="48" cy="60" rx="19" ry="13" fill="#fff" />
            <circle cx="66" cy="46" r="10.5" fill="#fff" />
            <path d="M43 57 C38 40 49 26 66 22 C60 34 58 46 51 58 Z" fill="var(--color-blueBrand-200, #BFDBFE)" />
            <path d="M75.5 44 L85 47 L75.5 50 Z" fill="var(--color-sun)" />
            <path d="M84 49 Q88 58 80 66" fill="none" stroke="var(--color-mint)" strokeWidth="3" />
          </g>
          <circle cx="68.5" cy="44" r="2.2" fill="#0B1530" />
          <ellipse cx="88" cy="56" rx="4.5" ry="2.4" transform="rotate(40 88 56)" fill="var(--color-mint)" />
          <ellipse cx="79" cy="60" rx="4.5" ry="2.4" transform="rotate(-35 79 60)" fill="var(--color-mint)" />
          <ellipse cx="85" cy="64" rx="4.5" ry="2.4" transform="rotate(30 85 64)" fill="var(--color-mint)" />
          <circle cx="62" cy="50" r="2.4" fill="#FBCFE8" />
        </>,
      );
  }
}

/**
 * Lets visitors pick a sticker up and drag it around; it springs back to its place when let go.
 * Purely playful (hidden from screen readers), so it never gets in the way of reading.
 */
export function DragToy({ children, className }: { children: React.ReactNode; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  return (
    <div
      ref={el}
      aria-hidden
      data-drag-toy
      title="Drag me!"
      className={cn("cursor-grab touch-none select-none active:cursor-grabbing", className)}
      onPointerDown={(e) => {
        const node = el.current;
        if (!node) return;
        node.setPointerCapture(e.pointerId);
        gsap.killTweensOf(node);
        const cur = { x: Number(gsap.getProperty(node, "x")) || 0, y: Number(gsap.getProperty(node, "y")) || 0 };
        start.current = { x: e.clientX - cur.x, y: e.clientY - cur.y, id: e.pointerId };
        gsap.to(node, { scale: 1.12, duration: 0.2, ease: "power2.out" });
      }}
      onPointerMove={(e) => {
        const node = el.current;
        const s = start.current;
        if (!node || !s || s.id !== e.pointerId) return;
        const x = e.clientX - s.x;
        const y = e.clientY - s.y;
        gsap.set(node, { x, y, rotation: Math.max(-14, Math.min(14, x / 12)) });
      }}
      onPointerUp={(e) => {
        const node = el.current;
        if (!node || !start.current) return;
        start.current = null;
        try { node.releasePointerCapture(e.pointerId); } catch {}
        const reduce = deviceWantsLessMotion();
        gsap.to(node, { x: 0, y: 0, rotation: 0, scale: 1, duration: reduce ? 0.3 : 1.1, ease: reduce ? "power2.out" : "elastic.out(1, 0.45)" });
      }}
      onPointerCancel={() => {
        const node = el.current;
        start.current = null;
        if (node) gsap.to(node, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.4 });
      }}
    >
      {children}
    </div>
  );
}
