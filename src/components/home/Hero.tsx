"use client";

import { graphemes } from "@/lib/emoji";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motionLevel, deviceWantsLessMotion } from "@/components/motion/MotionDirector";
import { ShieldCheck, Users } from "lucide-react";
import { Container } from "@/components/site/Container";
import { HeroArt } from "@/components/art/Illustrations";
import { parts, useSettings, useCopy } from "@/lib/site";
import { useContent } from "@/lib/useContent";
import { resolveHeroLayout } from "@/lib/heroLayout";
import { cn } from "@/lib/cn";
import { HeroWorld } from "@/components/three/HeroWorld";
import { HeroGround, HeroWave } from "@/components/site/PageHero";
import { accentVars, heroTheme } from "@/lib/heroTheme";
import { DragToy, StickerArt } from "./Stickers";

const RM = "(prefers-reduced-motion: reduce)";
function subscribeRM(cb: () => void) {
  const mq = window.matchMedia(RM);
  mq.addEventListener?.("change", cb);
  return () => mq.removeEventListener?.("change", cb);
}

/**
 * Rotating words after the headline (Know → Love → Live).
 * "type" types and deletes letter by letter; "fade" cross-fades whole words. Devices that ask for
 * reduced motion (common on Windows, Mac and iPad) get the gentle fade instead of a frozen word.
 */
function TypedWord({ words: raw, mode = "type", speed = 1, hold = false, startEmpty = false, onFirst, noCaret = false }: { words: string[]; mode?: string; speed?: number; hold?: boolean; startEmpty?: boolean; onFirst?: () => void; noCaret?: boolean }) {
  const words = (raw ?? []).map((w) => String(w).trim()).filter(Boolean);
  const key = words.join("|");
  const [i, setI] = useState(0);
  const [n, setN] = useState(startEmpty ? 0 : graphemes(words[0] ?? "").length);
  const first = useRef(false);
  const [del, setDel] = useState(false);
  const reduced = useSyncExternalStore(subscribeRM, () => deviceWantsLessMotion(), () => false);
  const [shown, setShown] = useState(true);

  const effective = mode === "static" || words.length < 2 ? "static" : reduced || mode === "fade" ? "fade" : "type";
  const k = Math.max(0.4, Math.min(3, speed || 1));

  // typing
  useEffect(() => {
    if (effective !== "type" || hold) return;
    const list = key.split("|");
    const w = graphemes(list[i % list.length] ?? "");
    if (!first.current && !del && n === w.length) {
      first.current = true;
      onFirst?.();
    }
    const t = setTimeout(
      () => {
        if (!del && n < w.length) setN(n + 1);
        else if (!del) setDel(true);
        else if (n > 0) setN(n - 1);
        else {
          setDel(false);
          setI((x) => x + 1);
        }
      },
      (!del && n === w.length ? 1600 : del ? 55 : 105) / k,
    );
    return () => clearTimeout(t);
  }, [effective, i, n, del, key, k, hold, onFirst]);

  // fading
  useEffect(() => {
    if (effective !== "fade") return;
    const out = setTimeout(() => setShown(false), 2200 / k);
    const next = setTimeout(() => { setI((x) => x + 1); setShown(true); }, 2600 / k);
    return () => { clearTimeout(out); clearTimeout(next); };
  }, [effective, i, k]);

  const w = words[i % Math.max(1, words.length)] ?? "";
  return (
    <span className="text-blueBrand-600" data-typed={effective}>
      {effective === "type" ? (
        <>
          <span aria-hidden>{hold ? "" : graphemes(w).slice(0, n).join("")}</span>
          {hold ? null : <span aria-hidden className="ml-0.5 inline-block w-[3px] animate-pulse bg-blueBrand-600 align-[-0.05em]" style={{ height: "0.85em", visibility: noCaret ? "hidden" : undefined }} />}
        </>
      ) : (
        <span aria-hidden className="inline-block transition-[opacity,transform] duration-300 ease-out" style={{ opacity: shown ? 1 : 0, transform: shown || reduced ? "none" : "translateY(0.12em)" }}>{w}</span>
      )}
      <span className="sr-only">{words.join(", ")}</span>
    </span>
  );
}


export function Hero() {
  const s = useSettings();
  const classes = useContent("classes") ?? [];
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || deviceWantsLessMotion()) return;
    if (motionLevel(s.animationLevel) !== "full") return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // entrances are CSS (globals.css); only the gentle float runs here, after the chips have popped in
      gsap.to("[data-chip]", { y: -8, duration: 2.4, yoyo: true, repeat: -1, ease: "sine.inOut", stagger: 0.4, delay: 1.3 });
      // scrolling away: words lift off slower than the page, the stickers and chips scatter outwards
      const st = { trigger: el, start: "top top", end: "bottom top", scrub: 0.5 };
      const move = (id: string, vars: gsap.TweenVars) => {
        const n = el.querySelector(`[data-hero-el="${id}"]`);
        if (n) gsap.to(n, { ...vars, ease: "none", scrollTrigger: st });
      };
      move("heading", { y: 60 });
      move("subtitle", { y: 90, opacity: 0.4 });
      move("times", { y: 110, opacity: 0.4 });
      move("badge", { y: 40 });
      move("logo", { x: -60, y: -30, rotation: -20 });
      move("sticker", { x: 50, y: -40, rotation: 90 });
      move("classes", { x: 70, y: 20 });
      move("teachers", { x: 50, y: 60 });
    }, el);
    // the chips and stickers follow the mouse at different depths (desktop). Uses the CSS `translate`
    // property, so it never fights the GSAP transforms (float + scroll scatter) on the same elements.
    let off = () => {};
    if (window.matchMedia("(pointer: fine)").matches) {
      const nodes = ["logo", "sticker", "classes", "teachers"].map((id) => el.querySelector<HTMLElement>(`[data-hero-el="${id}"]`)).filter(Boolean) as HTMLElement[];
      const cur = nodes.map(() => ({ x: 0, y: 0 }));
      let tx = 0, ty = 0, raf = 0;
      const step = () => {
        raf = 0;
        let moving = false;
        nodes.forEach((n, i) => {
          const d = 14 + i * 7;
          const c = cur[i];
          c.x += (tx * d - c.x) * 0.08;
          c.y += (ty * d * 0.7 - c.y) * 0.08;
          if (Math.abs(tx * d - c.x) > 0.2 || Math.abs(ty * d * 0.7 - c.y) > 0.2) moving = true;
          n.style.translate = `${c.x.toFixed(1)}px ${c.y.toFixed(1)}px`;
        });
        if (moving) raf = requestAnimationFrame(step);
      };
      const mv = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width - 0.5;
        ty = (e.clientY - r.top) / r.height - 0.5;
        if (!raf) raf = requestAnimationFrame(step);
      };
      el.addEventListener("pointermove", mv);
      off = () => {
        el.removeEventListener("pointermove", mv);
        cancelAnimationFrame(raf);
        nodes.forEach((n) => (n.style.translate = ""));
      };
    }
    return () => {
      off();
      ctx.revert();
    };
  }, [s.animationLevel]);

  const t = useCopy();
  // age span from the classes themselves (e.g. "Age 0–4" … "Age 11" → "0 to 11"), never a made-up range
  const nums = classes.flatMap((c) => ((c.ageRange ?? "").match(/\d+/g) ?? []).map(Number));
  const ages = nums.length ? `${Math.min(...nums)} to ${Math.max(...nums)}` : "";
  const [title1, ...rest] = s.heroTitle.split(" ");
  const L = resolveHeroLayout(s.heroLayout as never);
  /** Placement on the desktop canvas; phones/tablets use the stacked classes. */
  const place = (id: string, base: string, mobile = "") => {
    const b = L[id];
    return {
      "data-hero-el": id,
      className: cn(base, mobile, "lg:absolute lg:left-[var(--x)] lg:top-[var(--y)] lg:right-auto lg:bottom-auto lg:m-0 lg:[zoom:var(--s)]", b.w !== undefined ? "lg:w-[var(--w)] lg:max-w-none" : "lg:w-max"),
      style: { "--x": `${b.x}%`, "--y": `${b.y}%`, "--w": `${b.w ?? 0}%`, "--s": b.s ?? 1, zIndex: b.z } as React.CSSProperties,
    };
  };
  const show = (id: string) => !L[id].hidden;

  return (
    <section ref={ref} data-hero="" data-hero-style="home" data-accent="blue" style={accentVars("blue")} className="relative isolate overflow-hidden bg-cream">
      {/* same ground, disc, 3D layer and wave as every page hero (PageHero.tsx) */}
      <HeroGround theme={{ ...heroTheme("home"), density: 0.9 }} layout="side" avoid="left" shapes={false} sideFrom="lg" />
      <Container className="relative pb-20 pt-10 sm:pb-24 sm:pt-14 lg:pb-24">
        {/* desktop: a fixed-shape canvas (positions in %, text sized to the canvas) */}
        <div data-hero-canvas className="relative lg:aspect-[1216/660] lg:w-full lg:[container-type:inline-size]">
          <div className="lg:contents">
            {show("badge") ? (
              <div {...place("badge", "")}>
                <div data-h style={{ "--i": 0 } as React.CSSProperties} className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold shadow-soft ring-1 ring-ink/5">
                  <span className="h-2 w-2 rounded-full bg-blueBrand-500" /> {s.heroBadge}
                </div>
              </div>
            ) : null}
            {show("heading") ? (
              <h1 {...place("heading", "mt-5 font-display text-[2.9rem] font-extrabold leading-[0.98] sm:text-7xl lg:text-[6.2cqw]")}>
                <span data-h style={{ "--i": 1 } as React.CSSProperties} className="block">{[title1, ...rest].join(" ")}</span>
                {/* only the rotating word types (Know → Love → Live) */}
                <span data-h style={{ "--i": 2 } as React.CSSProperties} className="block min-h-[1em]"><TypedWord words={s.heroWords} mode={s.heroWordsEffect} speed={Number(s.heroWordsSpeed) || 1} startEmpty /></span>
                <span data-h style={{ "--i": 3 } as React.CSSProperties} className="block"><span className="squiggle text-blueBrand-600">{t("home.hero.highlight")}</span></span>
              </h1>
            ) : null}
            {show("subtitle") ? (
              <div {...place("subtitle", "mt-6 max-w-lg")}>
                <p data-h style={{ "--i": 4 } as React.CSSProperties} className="text-lg leading-8 text-ink/65 lg:text-[1.5cqw] lg:leading-[1.7]">{s.heroSubtitle}</p>
              </div>
            ) : null}
            {show("times") ? (
              <ul {...place("times", "mt-7 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6")}>
                {s.serviceTimes.map(parts).map(([a, b], i) => (
                  <li key={a} data-h style={{ "--i": 6 + i * 0.3 } as React.CSSProperties} className="flex items-baseline gap-2"><span className="h-1.5 w-1.5 shrink-0 -translate-y-0.5 rounded-full bg-blueBrand-500" /><span><span className="font-semibold">{a}</span> <span className="whitespace-nowrap text-ink/55">· {b}</span></span></li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="relative mx-auto mt-12 w-full max-w-[520px] lg:static lg:contents">
            {show("image") ? (
              <div {...place("image", "relative")}>
                {/* 17 Dec 2026: the hero picture is now an interactive 3D world (Noah's ark, rainbow, dove) */}
                <HeroWorld world="home" hint="compact" className="aspect-[46/42] w-full" fallback={<HeroArt className="w-full drop-shadow-[0_24px_40px_rgba(11,21,48,.15)]" />} />
              </div>
            ) : null}
            {show("logo") ? (
              <div {...place("logo", "absolute -left-3 -top-4 w-24 sm:-left-6 sm:w-28")}>
                <DragToy>
                  <div data-chip style={{ "--i": 0 } as React.CSSProperties}>
                    <StickerArt kind={s.heroSticker || "dove"} image={s.heroSticker === "crest" ? s.logoUrl : s.heroStickerImage} className="w-full" />
                  </div>
                </DragToy>
              </div>
            ) : null}
            {show("classes") && classes.length ? (
              <div {...place("classes", "absolute -left-2 bottom-16 sm:-left-6")}>
                <div data-chip style={{ "--i": 1 } as React.CSSProperties} className="flex items-center gap-2 rounded-2xl bg-ink px-3 py-2.5 text-white shadow-card">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-sun text-ink"><Users className="h-5 w-5" aria-hidden /></span>
                  <span className="leading-tight"><span className="block whitespace-nowrap font-display text-base font-bold">{classes.length} {classes.length === 1 ? "class" : "classes"}</span>{ages ? <span className="text-[11px] text-white/65">ages {ages}</span> : null}</span>
                </div>
              </div>
            ) : null}
            {show("sticker") ? (
              <div {...place("sticker", "absolute -right-2 -top-6 w-20 sm:w-24")}>
                <DragToy><StickerArt kind={s.heroSticker2 || "sun"} image={s.heroSticker2 === "crest" ? s.logoUrl : s.heroStickerImage} className="cm-spin-slow w-full lg:w-[7cqw]" /></DragToy>
              </div>
            ) : null}
            {show("teachers") ? (
              <div {...place("teachers", "absolute -bottom-3 right-2 sm:right-6")}>
                <div data-chip style={{ "--i": 3 } as React.CSSProperties} className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-sm font-bold shadow-card ring-1 ring-ink/5">
                  <ShieldCheck className="h-4 w-4 text-mint" aria-hidden /> Safe &amp; trained teachers
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </Container>
      <HeroWave />
    </section>
  );
}
