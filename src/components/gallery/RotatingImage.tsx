"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionLevel } from "@/components/motion/MotionDirector";
import { useSettings } from "@/lib/site";
import { sized } from "@/lib/img";
import { cn } from "@/lib/cn";

/**
 * A photo slot that cross-fades through several images on its own (with a slow Ken Burns drift).
 * `offset` staggers neighbouring slots so a collage never changes all at once.
 */
export function RotatingImage({
  images,
  alt = "",
  className,
  offset = 0,
  width = 900,
  height,
  paused,
  intervalMs,
}: {
  images: string[];
  alt?: string;
  className?: string;
  offset?: number;
  width?: number;
  height?: number;
  paused?: boolean;
  intervalMs?: number;
}) {
  const s = useSettings();
  const level = useMotionLevel();
  const list = images.filter(Boolean);
  const n = list.length;
  const [i, setI] = useState(offset % Math.max(1, n));
  const iRef = useRef(i);
  // the photo underneath while the new one fades in on top (never both half-transparent at once = no dip)
  const [prev, setPrev] = useState<number | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ms = intervalMs ?? Math.max(2, Number(s.galleryRotateSeconds) || 4) * 1000;
  const full = level === "full";
  const fadeMs = full ? 1200 : 500;

  // only rotate while visible (and the tab is shown): no work, and no changes, off screen
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (n < 2 || paused || level === "off" || !onScreen) return;
    let alive = true;
    let t = 0;
    const next = (delay: number) => {
      t = window.setTimeout(() => {
        if (document.visibilityState !== "visible") return next(ms);
        const cur = iRef.current;
        const k = (cur + 1) % n;
        // advance only once the next photo is decoded, so it never fades in half-loaded
        const im = new Image();
        im.src = sized(list[k], width, height);
        (im.decode ? im.decode() : Promise.resolve())
          .catch(() => {})
          .then(() => {
            if (!alive) return;
            iRef.current = k;
            setPrev(cur);
            setI(k);
            next(ms);
          });
      }, delay);
    };
    next(ms + (offset % 5) * 700);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- list content is captured by n/width/height; restarting on every render would reset the timer
  }, [n, paused, level, ms, offset, onScreen]);

  // once the new photo has faded in, drop the one underneath
  useEffect(() => {
    if (prev === null) return;
    const t = window.setTimeout(() => setPrev(null), fadeMs + 80);
    return () => window.clearTimeout(t);
  }, [prev, i, fadeMs]);

  if (!n) return <div className={cn("bg-paper", className)} />;
  const shown = prev !== null && prev !== i ? [prev, i] : [i];
  return (
    <div ref={box} className={cn("relative overflow-hidden", className)}>
      {shown.map((k) => {
        const top = k === i;
        const src = list[k];
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src + k}
            src={sized(src, width, height)}
            alt={top ? alt : ""}
            aria-hidden={!top}
            loading="lazy"
            decoding="async"
            className={cn("rotating-photo absolute inset-0 h-full w-full object-cover", top ? "z-[1]" : "z-0")}
            style={{
              animation: top && prev !== null ? `rp-in ${fadeMs}ms cubic-bezier(.23,1,.32,1) both` : undefined,
              transform: full ? (top ? "scale(1.06)" : "scale(1.03)") : undefined,
              transition: full ? `transform ${ms + 1500}ms linear` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}
