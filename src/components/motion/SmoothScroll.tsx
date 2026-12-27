"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { fxOn, useMotionLevel, deviceWantsLessMotion } from "./MotionDirector";
import { useSettings } from "@/lib/site";

/**
 * Lenis smooth scrolling, driven by GSAP's ticker so ScrollTrigger effects stay in step.
 * On only where it helps: mouse/trackpad, full motion, not in the CMS, and CMS → Site settings →
 * Smooth scrolling ≠ no. Touch screens keep native scrolling (momentum is already smooth there).
 * It pauses whenever a menu, drawer or dialog locks the page (body overflow hidden), and nested
 * scroll areas (menus, drawers, [data-lenis-prevent]) scroll natively.
 */
export function SmoothScroll() {
  const s = useSettings();
  const level = useMotionLevel();
  const path = usePathname() || "/";
  const admin = path.startsWith("/admin");
  const on = fxOn(s, "fxSmooth") && level === "full" && !admin;

  useEffect(() => {
    if (!on) return;
    if (!window.matchMedia("(pointer: fine)").matches || deviceWantsLessMotion()) return;
    let dead = false;
    let cleanup = () => {};
    void import("lenis").then(({ default: Lenis }) => {
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis({
        duration: 1.05,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        allowNestedScroll: true,
        anchors: { offset: -96 },
        prevent: (node: HTMLElement) => !!node.closest?.("[data-lenis-prevent],[role=dialog],dialog,[aria-modal=true]"),
      });
      lenis.on("scroll", ScrollTrigger.update);
      (window as Window & { __lenis?: unknown }).__lenis = lenis; // used by Back to top
      const tick = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      // menus, drawers and dialogs lock the page with body overflow: hidden — pause while they're open
      const sync = () => (document.body.style.overflow === "hidden" ? lenis.stop() : lenis.start());
      const mo = new MutationObserver(sync);
      mo.observe(document.body, { attributes: true, attributeFilter: ["style"] });
      sync();
      cleanup = () => {
        mo.disconnect();
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        delete (window as Window & { __lenis?: unknown }).__lenis;
        lenis.destroy();
      };
    });
    return () => {
      dead = true;
      cleanup();
    };
  }, [on]);

  // a page opened from a link starts at its hero. Back and Forward keep the place you were at; #links go to their section.
  const back = useRef(false);
  const prev = useRef(path);
  useEffect(() => {
    const pop = () => (back.current = true);
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    if (prev.current === path) return;
    prev.current = path;
    const popped = back.current;
    back.current = false;
    if (popped || window.location.hash || admin) return;
    const lenis = (window as Window & { __lenis?: { scrollTo: (y: number, o: object) => void } }).__lenis;
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    window.scrollTo({ top: 0, behavior: "instant" });
    ScrollTrigger.update();
  }, [path, admin]);

  return null;
}
