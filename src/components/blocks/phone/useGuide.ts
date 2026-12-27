"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { animate, useMotionValue } from "framer-motion";

/**
 * The hand that guides people around the phone. A chapter is a small script written with these moves; each one waits
 * for the last to finish, so what the hand does and what the page does always line up:
 *
 *   go(name)     glide to an element along a gentle arc (it notices: a soft ring and a lift as the hand arrives)
 *   tap(name)    glide there, press (hand and element dip together, a ripple spreads), let go, and only then act
 *   swipe(dy)    put a finger down and drag the page, which keeps rolling a little after it lets go
 *   type(text)   letters appear one at a time
 *
 * Elements are found by `data-tap="name"`. Everything is measured in the phone's own unscaled size, freshly each time.
 */
export type Guide = {
  say: (text: string) => void;
  wait: (ms: number) => Promise<void>;
  go: (name: string) => Promise<boolean>;
  tap: (name: string, act?: () => void) => Promise<boolean>;
  swipe: (dy: number) => Promise<void>;
  type: (text: string, set: (t: string) => void) => Promise<void>;
};
export type Chapter = { key: string; title: string; when?: () => boolean; start: () => void; play: (g: Guide) => Promise<void> };

class Stop extends Error {}

export function useGuide({ screen, chapters, running, size }: { screen: RefObject<HTMLDivElement | null>; chapters: Chapter[]; running: boolean; size: { w: number; h: number } }) {
  const x = useMotionValue(size.w * 0.7), y = useMotionValue(size.h * 0.72), press = useMotionValue(1), tilt = useMotionValue(0);
  const [show, setShow] = useState(false);
  const [ripple, setRipple] = useState(0);
  const [caption, setCaption] = useState("");
  const [chapter, setChapter] = useState(0);
  const at = useRef(0);
  const now = useRef(0);
  const list = useRef(chapters);
  useEffect(() => {
    list.current = chapters;
  });

  const find = useCallback((name: string) => {
    const all = screen.current ? [...screen.current.querySelectorAll<HTMLElement>(`[data-tap="${name}"]`)] : [];
    // the newest copy, if the last page is still sliding away
    return all.filter((e) => !e.closest("[data-leaving]")).pop() ?? null;
  }, [screen]);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const running_: { stop: () => void }[] = [];
    const check = () => {
      if (!alive) throw new Stop();
    };
    const wait = async (ms: number) => {
      await new Promise<void>((r) => setTimeout(r, ms));
      check();
    };
    const glide = async (from: number, to: number, o: Parameters<typeof animate>[2]) => {
      const a = animate(from, to, o as never) as unknown as { stop: () => void; then: (f: () => void) => Promise<void> };
      running_.push(a);
      await a;
      check();
    };
    const clear = (k: "near" | "down") => screen.current?.querySelectorAll(`[data-${k}]`).forEach((e) => e.removeAttribute(`data-${k}`));

    /** where to touch an element, in the phone's own size: its middle, or towards the right of a wide one so its words stay readable */
    const spot = (el: HTMLElement) => {
      const scr = screen.current!;
      const s = scr.getBoundingClientRect(), r = el.getBoundingClientRect(), k = s.width / scr.offsetWidth || 1;
      return { x: Math.max(10, Math.min(scr.offsetWidth - 10, (r.left + r.width * (r.width / k > 110 ? 0.76 : 0.5) - s.left) / k)), y: Math.max(10, Math.min(scr.offsetHeight - 10, (r.top + r.height / 2 - s.top) / k)) };
    };
    const reveal = async (el: HTMLElement) => {
      const pane = el.closest<HTMLElement>("[data-pane]");
      if (!pane) return;
      const p = pane.getBoundingClientRect(), r = el.getBoundingClientRect(), k = p.height / pane.offsetHeight || 1;
      const below = (r.bottom - p.bottom) / k + 22, above = (p.top - r.top) / k + 14;
      if (below > 22) await swipe(below + 40);
      else if (above > 14) await swipe(-(above + 20));
    };
    const go = async (name: string) => {
      check();
      let el = find(name);
      for (let i = 0; !el && i < 12; i++) {
        await wait(80);
        el = find(name);
      }
      if (!el) return false;
      await reveal(el);
      setShow(true);
      clear("near");
      const a = { x: x.get(), y: y.get() }, b = spot(el), far = Math.hypot(b.x - a.x, b.y - a.y);
      // a gentle arc, like a wrist turning, slower over longer distances
      const bend = Math.min(34, far * 0.16) * (b.x >= a.x ? -1 : 1), nx = far ? -(b.y - a.y) / far : 0, ny = far ? (b.x - a.x) / far : 0;
      animate(tilt, Math.max(-9, Math.min(9, (b.x - a.x) * 0.05)), { duration: 0.3 });
      let noticed = false;
      await glide(0, 1, {
        duration: Math.max(0.42, Math.min(0.95, 0.34 + far / 620)),
        ease: [0.45, 0.05, 0.2, 1],
        onUpdate: (t: number) => {
          const q = t > 0.7 ? spot(el!) : b; // the page may still be settling: land on where it is now
          const u = 1 - t, cx = (a.x + q.x) / 2 + nx * bend, cy = (a.y + q.y) / 2 + ny * bend;
          x.set(u * u * a.x + 2 * u * t * cx + t * t * q.x);
          y.set(u * u * a.y + 2 * u * t * cy + t * t * q.y);
          if (!noticed && t > 0.78) {
            noticed = true;
            el!.setAttribute("data-near", "");
          }
        },
      });
      animate(tilt, 0, { duration: 0.35 });
      return true;
    };
    const tap = async (name: string, act?: () => void) => {
      if (!(await go(name))) return false;
      await wait(150);
      const el = find(name);
      if (!el) return false;
      const p = spot(el);
      x.set(p.x);
      y.set(p.y);
      el.setAttribute("data-down", "");
      screen.current?.dispatchEvent(new CustomEvent("pm:tap", { detail: { name, x: p.x, y: p.y } }));
      setRipple((n) => n + 1);
      await glide(1, 0.82, { duration: 0.12, onUpdate: (v: number) => press.set(v) });
      await wait(70);
      clear("down");
      clear("near");
      act?.();
      await glide(0.82, 1, { type: "spring", stiffness: 420, damping: 18, onUpdate: (v: number) => press.set(v) });
      return true;
    };
    const swipe = async (dy: number) => {
      const pane = screen.current ? screen.current.querySelector<HTMLElement>("[data-pane]") : null;
      if (!pane) return;
      const from = pane.scrollTop, want = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, from + dy)), d = want - from;
      if (Math.abs(d) < 6) return;
      setShow(true);
      clear("near");
      const drag = Math.sign(d) * Math.min(190, Math.abs(d) * 0.72), y0 = d > 0 ? size.h * 0.72 : size.h * 0.4, x0 = size.w * 0.66;
      const a = { x: x.get(), y: y.get() };
      await glide(0, 1, { duration: 0.42, ease: "easeInOut", onUpdate: (t: number) => { x.set(a.x + (x0 - a.x) * t); y.set(a.y + (y0 - a.y) * t); } });
      setRipple((n) => n + 1);
      await glide(1, 0.86, { duration: 0.1, onUpdate: (v: number) => press.set(v) });
      const part = drag / d;
      await glide(0, 1, { duration: 0.5, ease: [0.3, 0, 0.5, 1], onUpdate: (t: number) => { y.set(y0 - drag * t); x.set(x0 + Math.sin(t * 2) * 7); pane.scrollTop = from + d * part * t; } });
      animate(0.86, 1, { duration: 0.2, onUpdate: (v) => press.set(v) });
      const rest = pane.scrollTop;
      await glide(0, 1, { duration: 0.55, ease: [0.1, 0.7, 0.2, 1], onUpdate: (t: number) => { pane.scrollTop = rest + (want - rest) * t; } });
    };
    const type = async (text: string, set: (t: string) => void) => {
      for (let i = 1; i <= text.length; i++) {
        set(text.slice(0, i));
        await wait(170 + (i % 3) * 45);
      }
    };
    const guide: Guide = { say: (t) => { check(); setCaption(t); setChapter(now.current); }, wait, go, tap, swipe, type };

    (async () => {
      try {
        await wait(350);
        for (;;) {
          // carries on with the chapter it was in when the phone scrolled out of view
          const all = list.current;
          const i = at.current % all.length, c = all[i];
          if (c.when && !c.when()) {
            at.current++;
            await wait(0);
            continue;
          }
          now.current = i; // shown together with its first words
          c.start();
          await wait(250);
          await c.play(guide);
          at.current++;
          await wait(250);
        }
      } catch (e) {
        if (!(e instanceof Stop)) throw e;
      }
    })();
    return () => {
      alive = false;
      running_.forEach((a) => a.stop());
      clear("near");
      clear("down");
      press.set(1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- motion values and refs are stable
  }, [running, find, size.w, size.h]);

  return { x, y, press, tilt, show, setShow, ripple, caption, chapter, restart: () => { at.current = 0; } };
}
