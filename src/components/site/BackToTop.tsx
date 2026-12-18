"use client";

import { deviceWantsLessMotion } from "@/components/motion/MotionDirector";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/cn";

type LenisLike = { scrollTo: (target: number, opts?: { duration?: number; immediate?: boolean; onComplete?: () => void }) => void };

/** Scroll to the very top — through Lenis when smooth scrolling is on, natively otherwise — then put
 *  keyboard focus back at the start of the page content. Shared by the floating button and the footer. */
export function scrollToTop() {
  const reduce = deviceWantsLessMotion() || document.documentElement.dataset.motion === "off";
  const lenis = (window as Window & { __lenis?: LenisLike }).__lenis;
  const focusTop = () => {
    const main = document.getElementById("main");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
  };
  if (lenis && !reduce) {
    lenis.scrollTo(0, { duration: 1.1, onComplete: focusTop });
  } else {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    window.setTimeout(focusTop, reduce ? 0 : 700);
  }
}

/**
 * Floating "Back to top" on every public page: appears after you have scrolled a screen or so, shows
 * how far down the page you are with a ring, sits bottom-right above the iPhone home bar, and moves up
 * when the shop's bag button is on screen. 48px target; hidden in print and in the CMS.
 */
export function BackToTop() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lift, setLift] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      setShow(y > Math.min(640, window.innerHeight * 0.9) && max > window.innerHeight * 0.6);
      setProgress(max > 0 ? Math.min(1, y / max) : 0);
      setLift(!!document.querySelector("[data-float-bag]"));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [path]);

  if (path?.startsWith("/admin")) return null;
  const C = 2 * Math.PI * 21;
  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className={cn(
        "no-print fixed right-4 z-[55] grid h-12 w-12 place-items-center rounded-full bg-white text-ink shadow-[0_12px_30px_-10px_rgba(11,21,48,.45)] ring-1 ring-ink/10 transition-[opacity,translate,bottom] duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blueBrand-500/50 active:scale-95 sm:right-6",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
        lift ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]",
      )}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeOpacity=".08" strokeWidth="3" />
        <circle cx="24" cy="24" r="21" fill="none" stroke="var(--color-blueBrand-600, #2563EB)" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
      </svg>
      <ArrowUp className="relative h-5 w-5" aria-hidden />
    </button>
  );
}
