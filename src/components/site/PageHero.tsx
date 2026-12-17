"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);
import { ChevronRight, Home } from "lucide-react";
import { Container } from "./Container";
import { Eyebrow } from "@/components/ui/Reveal";
import { SplitWords } from "@/components/motion/SplitWords";
import { fxOn, motionLevel } from "@/components/motion/MotionDirector";
import { HeroScene } from "@/components/motion/HeroScene";
import { JsonLd } from "./JsonLd";
import { abs } from "@/lib/seo";
import { DragToy, StickerArt } from "@/components/home/Stickers";
import { useContent } from "@/lib/useContent";
import { seedHeroes } from "@/lib/cms/seed/content";
import { useSettings } from "@/lib/site";
import { sized } from "@/lib/img";
import { buildNav } from "@/lib/nav";
import { cn } from "@/lib/cn";
import type { HeroDoc } from "@/lib/cms/types";
import { HeroClouds, HeroDoodles, HeroKidsGroup } from "./HeroKids";
import { ACCENTS, accentVars, heroTheme, type HeroTheme } from "@/lib/heroTheme";

/** Stagger index (and optional start tilt) for the CSS hero entrance. */
const ix = (i: number, r?: number) => ({ "--i": i, ...(r !== undefined ? { "--r": `${r}deg` } : {}) }) as React.CSSProperties;

/** Breadcrumb trail from the menu structure (Home › Section › Page). */
function useCrumbs(extra?: string) {
  const path = (usePathname() || "/").replace(/\/+$/, "/");
  const s = useSettings();
  const crumbs: Array<{ href: string; label: string }> = [];
  for (const n of buildNav(s.menu)) {
    if (n.href === "/") continue;
    const kids = n.children ?? [];
    const child = kids.find((c) => c.href === path);
    if (path.startsWith(n.href) || child) {
      crumbs.push({ href: n.href, label: n.label });
      if (child && child.href !== n.href) crumbs.push({ href: child.href, label: child.label });
      break;
    }
  }
  if (extra) crumbs.push({ href: "", label: extra });
  return crumbs;
}

const PAGE_LABEL: Record<string, string> = { safeguarding: "Safeguarding", accessibility: "Accessibility", privacy: "Privacy", terms: "Terms of use" };

/** Older saved layouts map onto the new ones. */
export function heroStyle(raw: string | undefined, hasImage: boolean) {
  const v = (raw || "").toLowerCase();
  if (v === "collage") return "poster";
  if (v === "photo") return "strip";
  if (["poster", "scatter", "strip", "plain"].includes(v)) return v;
  return hasImage ? "poster" : "plain";
}

/** A draggable sticker placed absolutely in the hero art. */
function Sticker({ kind, className }: { kind: "sun" | "star" | "heart" | "spark" | "rainbow"; className?: string }) {
  return (
    <div className={cn("absolute z-20", className)}>
      <DragToy className="h-full w-full"><StickerArt kind={kind === "spark" ? "star" : kind} className="h-full w-full" /></DragToy>
    </div>
  );
}

/** A photo printed like a polaroid. */
function Polaroid({ src, i, r, className, w = 520, h = 620 }: { src: string; i: number; r: number; className?: string; w?: number; h?: number }) {
  return (
    <div className="cm-float" style={{ animationDelay: `${-i * 1.3}s` }}>
      <figure data-hero-img style={ix(i, r)} className={cn("rounded-[1.2rem] bg-white p-2 pb-6 shadow-[0_24px_50px_-22px_rgba(11,21,48,.55)] ring-1 ring-ink/5", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sized(src, w, h)} alt="" loading={i < 2 ? "eager" : "lazy"} decoding="async" className="aspect-[5/6] w-full rounded-[0.8rem] object-cover" />
      </figure>
    </div>
  );
}


/** The shared ground every hero sits on: dot grid, a flat accent disc with a line ring, and the 3D shapes. */
export function HeroGround({ theme, layout, avoid }: { theme: HeroTheme; layout: "side" | "center" | "plain"; avoid: "left" | "center" }) {
  return (
    <>
      <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(180deg,#000_20%,transparent_85%)]" />
      {/* the wrapper takes GSAP's scroll drift; the disc inside keeps its CSS grow-in (they never share a transform) */}
      <div aria-hidden data-hero-drift className="pointer-events-none absolute inset-0">
      <div data-hero-disc className={cn("absolute aspect-square rounded-full bg-[var(--hx-soft)]",
        layout === "side"
          ? "-right-[38%] bottom-[-8%] w-[115vw] sm:-right-[20%] sm:w-[85vw] lg:-right-[6%] lg:bottom-auto lg:top-[6%] lg:w-[min(52vw,760px)]"
          : layout === "plain"
            ? "-right-[34%] -top-[18%] w-[72vw] sm:-right-[16%] sm:w-[52vw] lg:-right-[6%] lg:top-[6%] lg:w-[min(52vw,760px)]"
            : "left-1/2 top-[46%] w-[150vw] -translate-x-1/2 sm:w-[110vw] lg:top-[40%] lg:w-[min(86vw,1180px)]")}>
        <span className={cn("absolute inset-[-3.5%] rounded-full border-2 border-dashed border-[var(--hx)] opacity-40", layout === "center" ? "hidden" : "hidden sm:block")} />
      </div>
      </div>
      {/* tucked under the wave at the bottom, clear of the words; left out of the short plain heroes */}
      {theme.word && layout !== "plain" ? (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 hidden select-none overflow-hidden sm:block">
          <span data-hero-word className="hero-word block whitespace-nowrap font-display font-extrabold leading-none">{theme.word}</span>
        </div>
      ) : null}
      {/* short heroes without photos have no room for shapes below the words on phones/tablets */}
      <HeroScene avoid={avoid} density={theme.density} motif={theme.motif} accent={ACCENTS[theme.accent].three} className={layout === "plain" ? "hidden lg:block" : undefined} />
    </>
  );
}

/** The wave that hands each hero over to the page below. */
export function HeroWave() {
  return (
    <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[-1px] z-10 h-8 w-full text-[var(--hero-next,var(--color-cream))] sm:h-14">
      <path d="M0 48 C 240 92 480 6 720 34 C 960 62 1200 12 1440 40 L1440 80 L0 80 Z" fill="currentColor" />
    </svg>
  );
}

/**
 * The hero shell used by every page: accent colours, ground, wave and motion (GSAP pointer
 * parallax, the disc settling in on load and drifting on scroll, the photo fan opening). Nothing
 * here ever starts at opacity 0, so words and photos can't be left hidden if a script stops.
 */
export function HeroFrame({ page, layout = "side", children, className, tag = "section", style }: {
  page: string;
  /** side: art right of the words · center: art under centred words · plain: no art on phones */
  layout?: "side" | "center" | "plain";
  children: React.ReactNode;
  className?: string;
  tag?: "section" | "header";
  /** CMS layout name, for tests and styling hooks */
  style?: string;
}) {
  const s = useSettings();
  const theme = heroTheme(page);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const level = motionLevel(s.animationLevel);
    if (level === "off") return;
    const disc = el.querySelector<HTMLElement>("[data-hero-drift]");
    const art = el.querySelector<HTMLElement>("[data-hero-art]");
    const ctx = gsap.context(() => {
      // (the disc's own grow-in on load is CSS — globals.css "hero-disc" — so it starts with the first paint)
      if (level !== "full" || !fxOn(s, "fxParallax")) return;
      // scrolling away: the art drifts up slower than the page and the disc sinks a little
      const st = { trigger: el, start: "top top", end: "bottom top", scrub: 0.5 };
      if (art) gsap.fromTo(art, { yPercent: 0 }, { yPercent: 12, ease: "none", scrollTrigger: st });
      if (disc) gsap.fromTo(disc, { yPercent: 0 }, { yPercent: 8, ease: "none", scrollTrigger: st });
      // the kids sink behind the hill as the hero scrolls away
      const kids = el.querySelector<HTMLElement>("[data-hero-kids]");
      if (kids) gsap.fromTo(kids, { y: 0 }, { y: 60, ease: "none", scrollTrigger: st });
      // the big outlined word slides sideways
      const word = el.querySelector<HTMLElement>("[data-hero-word]");
      if (word) gsap.fromTo(word, { xPercent: 0 }, { xPercent: -14, ease: "none", scrollTrigger: st });
      // strip: the fan of photos opens out as you scroll
      const fan = Array.from(el.querySelectorAll<HTMLElement>("[data-fan]"));
      if (fan.length) {
        const tl = gsap.timeline({ scrollTrigger: { ...st, scrub: 0.6 } });
        fan.forEach((f) => {
          const d = parseFloat(f.dataset.fan || "0");
          tl.to(f, { x: d * 26, y: -Math.abs(d) * 6, rotation: d * 2.5, ease: "none" }, 0);
        });
      }
    }, el);
    // pointer parallax on the layers marked data-depth (mouse and trackpad only)
    let off = () => {};
    if (level === "full" && window.matchMedia("(pointer: fine)").matches) {
      const layers = Array.from(el.querySelectorAll<HTMLElement>("[data-depth]"));
      const tos = layers.map((l) => [gsap.quickTo(l, "x", { duration: 0.8, ease: "power3.out" }), gsap.quickTo(l, "y", { duration: 0.8, ease: "power3.out" })] as const);
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        layers.forEach((l, i) => {
          const d = parseFloat(l.dataset.depth || "10");
          tos[i][0](px * d);
          tos[i][1](py * d);
        });
      };
      el.addEventListener("pointermove", move);
      off = () => {
        el.removeEventListener("pointermove", move);
        gsap.set(layers, { clearProps: "transform" });
      };
    }
    return () => {
      off();
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, style, s.animationLevel, (s as unknown as Record<string, string>).fxParallax]);

  const Tag = tag;
  return (
    <Tag
      ref={ref as React.RefObject<HTMLElement & HTMLDivElement>}
      data-hero=""
      data-hero-style={style}
      data-accent={theme.accent}
      style={accentVars(theme.accent)}
      className={cn("relative isolate overflow-hidden bg-cream", className)}
    >
      <HeroGround theme={theme} layout={layout} avoid={layout === "side" ? "left" : "center"} />
      {/* children's elements: paper clouds, crayon doodles, kids peeking over the hill (HeroKids.tsx) */}
      <HeroClouds />
      <HeroDoodles layout={layout} style={style} />
      <HeroKidsGroup accent={theme.accent} layout={layout} />
      {children}
      <HeroWave />
    </Tag>
  );
}

/** Breadcrumb row, always top-left of the hero so every page reads the same way. */
export function HeroCrumbs({ crumbs }: { crumbs: Array<{ href: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb" data-ph style={ix(0)} className="relative z-10 flex flex-wrap items-center gap-1 text-sm font-bold text-ink/60">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1 rounded-full pr-1 hover:text-[var(--hx-ink)]">
        <Home className="h-3.5 w-3.5" aria-hidden /> Home
      </Link>
      {crumbs.map((c, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden />
          {c.href && i < crumbs.length - 1 ? (
            <Link href={c.href} className="inline-flex min-h-11 items-center hover:text-[var(--hx-ink)]">{c.label}</Link>
          ) : (
            <span aria-current="page" className="text-ink">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

/**
 * Page hero, editable per page in the CMS (Website → Page heroes). One design language on every
 * page — same type scale, spacing, breadcrumb, accent disc, wave and motion — with the page's own
 * accent colour, 3D motif and sticker (src/lib/heroTheme.ts). The words never sit on a photo.
 *  - poster:  big lettering left, the main photo in an arched window right, stickers and polaroids
 *  - scatter: centred words with polaroid photos floating around them
 *  - strip:   words, then a fan of tilted photos that spreads as you scroll
 *  - plain:   words left, the accent disc, the page's sticker and the 3D shapes right
 * Props are the fallback when the CMS has no hero for the page.
 */
export function PageHero({
  page,
  eyebrow,
  title,
  intro,
  children,
  crumb,
  noCrumbs,
  className,
  image,
}: {
  page: string;
  /** fallback image when the page has no hero in the CMS (custom pages) */
  image?: string;
  eyebrow?: string;
  title?: string;
  intro?: string;
  children?: React.ReactNode;
  /** extra breadcrumb (e.g. the class or album name) */
  crumb?: string;
  /** leave out the breadcrumb trail */
  noCrumbs?: boolean;
  className?: string;
  /** @deprecated kept for older callers */
  art?: React.ReactNode;
}) {
  const heroes = useContent("heroes");
  const seed = seedHeroes.find((h) => h.id === page);
  const h: Partial<HeroDoc> = heroes?.find((x) => x.id === page) ?? seed ?? {};
  const t = h.title || title || "";
  const eb = h.eyebrow || eyebrow;
  const intr = h.intro || intro;
  const imgs = [h.image || image, ...(h.images ?? [])].filter(Boolean) as string[];
  const style = heroStyle(h.style as string, imgs.length > 0);
  const navCrumbs = useCrumbs(crumb);
  const crumbs = navCrumbs.length ? navCrumbs : PAGE_LABEL[page] ? [{ href: "", label: PAGE_LABEL[page] }] : navCrumbs;
  const theme = heroTheme(page);
  const shape = imgs.length ? style : "plain";
  const center = shape === "scatter" || shape === "strip";

  const crumbLd = crumbs.length ? (
    <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ label: "Home", href: "/" }, ...crumbs].map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: abs(c.href) } : {}) })) }} />
  ) : null;

  const Words = (
    <div className={cn("relative z-10 min-w-0", center ? "mx-auto max-w-3xl text-center" : "max-w-2xl")}>
      {eb ? <div data-ph style={ix(1)}><Eyebrow tone={ACCENTS[theme.accent].tone}>{eb}</Eyebrow></div> : null}
      <h1 className={cn("hero-title mt-4 font-display font-extrabold text-ink text-balance", center && "mx-auto")}>
        <SplitWords hero text={t} mark="squiggle" />
      </h1>
      {intr ? <p data-ph style={ix(2)} className={cn("mt-5 max-w-[34rem] text-lg leading-8 text-ink/70", center && "mx-auto")}>{intr}</p> : null}
      {children ? <div data-ph style={ix(4)} className={cn("mt-6", center && "flex flex-col items-center")}>{children}</div> : null}
    </div>
  );

  let Art: React.ReactNode = null;
  if (shape === "poster") {
    Art = (
      <div data-hero-art className="relative mx-auto w-[74%] max-w-[330px] sm:max-w-[400px] lg:w-full lg:max-w-[470px]">
        <div data-depth="12" className="relative" aria-hidden>
          <div data-hero-img style={ix(0, 0)} className="overflow-hidden rounded-t-[999px] rounded-b-[2.2rem] border-[6px] border-white bg-white shadow-[0_40px_80px_-30px_rgba(11,21,48,.5)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sized(imgs[0], 1000, 1200)} alt="" fetchPriority="high" decoding="async" width={1000} height={1200} className="aspect-[5/6] w-full object-cover" />
          </div>
        </div>
        {imgs[1] ? <div data-depth="-20" className="absolute -left-8 bottom-[8%] w-[36%] sm:-left-12"><Polaroid src={imgs[1]} i={1} r={-8} className="-rotate-[8deg]" /></div> : null}
        {imgs[2] ? <div data-depth="24" className="absolute -right-6 top-[42%] w-[32%] sm:-right-10 lg:-right-4 xl:-right-10"><Polaroid src={imgs[2]} i={2} r={7} className="rotate-[7deg]" /></div> : null}
        <div data-depth="-14"><Sticker kind="sun" className="cm-spin-slow -right-3 -top-4 h-16 w-16 sm:h-24 sm:w-24" /></div>
        <div data-depth="18"><Sticker kind={theme.sticker} className="cm-bob -left-4 top-[16%] h-11 w-11 sm:h-14 sm:w-14" /></div>
      </div>
    );
  } else if (shape === "scatter") {
    const spots = [
      "lg:left-[0%] lg:top-[16%] lg:w-[14%] lg:-rotate-[9deg]",
      "lg:right-[1%] lg:top-[12%] lg:w-[13%] lg:rotate-[8deg]",
      "lg:left-[6%] lg:bottom-[6%] lg:w-[11%] lg:rotate-[6deg]",
      "lg:right-[7%] lg:bottom-[4%] lg:w-[12%] lg:-rotate-[6deg]",
    ];
    const rot = [-9, 8, 6, -6];
    Art = (
      <div data-hero-art aria-hidden className="relative z-0 mt-10 flex justify-center gap-3 lg:pointer-events-none lg:absolute lg:inset-0 lg:mt-0 lg:block">
        {imgs.slice(0, 4).map((src, i) => (
          <div key={src + i} data-depth={String([16, -20, 22, -14][i])} className={cn("pointer-events-auto w-[28%] max-w-[140px] shrink-0 lg:absolute lg:max-w-none", spots[i], i % 2 ? "rotate-[5deg]" : "-rotate-[5deg]", i > 2 && "hidden sm:block")}>
            <Polaroid src={src} i={i} r={rot[i]} />
          </div>
        ))}
        <Sticker kind={theme.sticker} className="cm-bob pointer-events-auto hidden lg:block left-[21%] top-[12%] h-12 w-12" />
        <Sticker kind="sun" className="cm-spin-slow pointer-events-auto hidden lg:block right-[20%] bottom-[10%] h-14 w-14" />
      </div>
    );
  } else if (shape === "strip") {
    const fan = imgs.slice(0, 5);
    const mid = (fan.length - 1) / 2;
    Art = (
      <div data-hero-art aria-hidden data-hero-fan className="relative mx-auto mt-10 flex max-w-4xl items-end justify-center sm:mt-12">
        {fan.map((src, i) => {
          const d = i - mid;
          return (
            <div key={src + i} className={cn("relative w-[31%] max-w-[190px] shrink-0", Math.abs(d) > 1 && "hidden sm:block")} style={{ marginLeft: i ? "-3%" : 0, zIndex: 10 - Math.abs(Math.round(d)), transform: `translateY(${Math.abs(d) * 16}px) rotate(${d * 6}deg)` }}>
              <div data-fan={d}><Polaroid src={src} i={i} r={d * 6} w={600} h={720} /></div>
            </div>
          );
        })}
        <Sticker kind={theme.sticker} className="cm-bob -top-6 left-[8%] hidden h-12 w-12 sm:block" />
      </div>
    );
  } else {
    // plain: the page's sticker sits on the accent disc (desktop); the disc and 3D shapes carry phones
    Art = (
      <div data-hero-art aria-hidden className="relative hidden lg:block">
        <div data-depth="16" className="relative mx-auto aspect-square w-[62%] max-w-[300px]">
          <div data-hero-img style={ix(0, -6)} className="h-full w-full"><Sticker kind={theme.sticker} className="cm-bob inset-0 h-full w-full" /></div>
        </div>
        <div data-depth="-22"><Sticker kind="sun" className="cm-spin-slow right-[6%] -top-2 h-16 w-16" /></div>
      </div>
    );
  }

  return (
    <HeroFrame page={page} layout={center ? "center" : shape === "plain" ? "plain" : "side"} style={shape} className={className}>
      <Container className={cn("relative flex flex-col pb-16 pt-5 sm:pb-24 sm:pt-7", shape === "plain" ? "lg:min-h-[440px]" : "lg:min-h-[clamp(560px,74svh,700px)]")}>
        {crumbLd}
        {crumbs.length && !noCrumbs ? <HeroCrumbs crumbs={crumbs} /> : null}
        <div className={cn("relative flex flex-1 flex-col justify-center pt-4 sm:pt-6",
          !center && "lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-12",
          shape === "poster" && "gap-10")}>
          {Words}
          {Art}
        </div>
      </Container>
    </HeroFrame>
  );
}
