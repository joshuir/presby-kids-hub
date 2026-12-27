"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import gsap from "gsap";
import { fxOn, useMotionLevel } from "./MotionDirector";
import { useSettings } from "@/lib/site";
import { ACCENTS, heroTheme } from "@/lib/heroTheme";

/**
 * Page transitions: clicking a link inside the site grows a circle from the click point, the page changes
 * underneath, then the circle opens again onto the new page. The circle is the page's own cream with the next
 * page's accent on the heart and a thin ring — a saturated full-screen colour read as a flash on every click.
 * Full motion only, CMS → Site settings → "Fade between pages" ≠ no. Never blocks navigation: if anything
 * goes wrong the link still works and the curtain always lifts (2 s safety timer).
 */
const KEY: Record<string, string> = { "": "home", about: "about", classes: "classes", events: "events", blog: "blog", gallery: "gallery", games: "games", contact: "contact", collection: "collection", shop: "collection", safeguarding: "safeguarding", accessibility: "accessibility", privacy: "privacy", terms: "terms", cookies: "cookies", resources: "resources", mascots: "mascots" };
const pageOf = (path: string) => {
  const seg = path.replace(/^\/+/, "").split("/");
  if (seg[0] === "gallery" && seg[1] === "resources") return "resources";
  if (seg[0] === "games" && seg[1] === "videos") return "videos";
  if (seg[0] === "classes" && seg[1] === "lesson") return "lesson";
  if (seg[0] === "classes" && seg[1] === "view") return "class-view";
  return KEY[seg[0] ?? ""] ?? "default";
};

export function PageCurtain() {
  const s = useSettings();
  const level = useMotionLevel();
  const router = useRouter();
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const pending = useRef<{ at: [number, number]; timer: number } | null>(null);
  const on = level === "full" && fxOn(s, "fxPageFade");

  const lift = () => {
    const el = box.current;
    const p = pending.current;
    if (!el || !p) return;
    clearTimeout(p.timer);
    pending.current = null;
    const cx = innerWidth / 2;
    gsap.killTweensOf(el);
    gsap.to(el, {
      clipPath: `circle(0px at ${cx}px ${innerHeight * 0.35}px)`,
      duration: 0.55,
      delay: 0.08,
      ease: "power3.out",
      onComplete: () => {
        gsap.set(el, { visibility: "hidden" });
      },
    });
  };

  // cover on click
  useEffect(() => {
    if (!on) return;
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.noCurtain !== undefined) return;
      const href = a.getAttribute("href") || "";
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname.startsWith("/admin") || location.pathname.startsWith("/admin")) return;
      const same = url.pathname.replace(/\/+$/, "") === location.pathname.replace(/\/+$/, "");
      if (same) return; // hash or query on the same page: no curtain
      const el = box.current;
      if (!el) return;
      e.preventDefault();
      const accent = ACCENTS[heroTheme(pageOf(url.pathname)).accent];
      el.style.setProperty("--curtain", accent.hx);
      el.style.setProperty("--curtain-ink", accent.ink);
      const at: [number, number] = [e.clientX, e.clientY];
      pending.current = { at, timer: window.setTimeout(() => lift(), 2000) };
      gsap.killTweensOf(el);
      gsap.fromTo(
        el,
        { clipPath: `circle(0px at ${at[0]}px ${at[1]}px)`, visibility: "visible" },
        {
          clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${at[0]}px ${at[1]}px)`,
          duration: 0.45,
          ease: "power3.in",
          onComplete: () => {
            router.push(url.pathname + url.search + url.hash);
          },
        },
      );
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [on, router]);


  // reveal when the new page is in
  useEffect(() => lift(), [path]);

  return (
    <div ref={box} aria-hidden className="page-curtain pointer-events-none fixed inset-0 z-[200] grid place-items-center bg-cream" style={{ visibility: "hidden" }}>
      <svg viewBox="0 0 64 64" className="h-14 w-14 text-[var(--curtain,#2563EB)]" aria-hidden>
        <path d="M32 54 C 8 38 4 22 16 14 C 24 9 30 14 32 20 C 34 14 40 9 48 14 C 60 22 56 38 32 54Z" fill="currentColor" />
      </svg>
    </div>
  );
}
