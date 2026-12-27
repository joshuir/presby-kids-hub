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
import { useContent } from "@/lib/useContent";
import { seedHeroes } from "@/lib/cms/seed/content";
import { useSettings } from "@/lib/site";
import { buildNav } from "@/lib/nav";
import { cn } from "@/lib/cn";
import type { HeroDoc } from "@/lib/cms/types";
import { PresbyMascot } from "@/components/mascots/PresbyMascot";
import type { CrewId, CrewPose } from "@/lib/presbyMascots";
import { HeroWorld } from "@/components/three/HeroWorld";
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

const PAGE_LABEL: Record<string, string> = { safeguarding: "Safeguarding", accessibility: "Accessibility", privacy: "Privacy", terms: "Terms of use", cookies: "Cookies" };

/** Older saved layouts map onto the new ones. */
export function heroStyle(raw: string | undefined, hasImage: boolean) {
  const v = (raw || "").toLowerCase();
  if (v === "collage") return "poster";
  if (v === "photo") return "strip";
  if (["poster", "scatter", "strip", "plain"].includes(v)) return v;
  return hasImage ? "poster" : "plain";
}

/** A page's interactive 3D world; its still picture shows first, and stays when 3D can't run. */
export function HeroWorldArt({ page, className, hint }: { page: string; className?: string; hint?: "pill" | "compact" }) {
  const heroes = useContent("heroes");
  const doc: Partial<HeroDoc> | undefined = heroes?.find((h) => h.id === page) ?? seedHeroes.find((h) => h.id === page);
  return (
    <div data-hero-art className={cn("relative", className)}>
      <HeroWorld
        world={page}
        hint={hint}
        off={doc?.world3d === "off"}
        grab={doc?.worldGrab !== "no"}
        phones={doc?.worldPhones === "still" ? "still" : "3d"}
        scale={doc?.worldScale ? Math.max(0.6, Math.min(1.3, doc.worldScale / 100)) : 1}
        className="h-full w-full"
      />
    </div>
  );
}

/** The shared ground every hero sits on: dot grid, a flat accent disc with a line ring, and the 3D shapes. */
export function HeroGround({ theme, layout, avoid, shapes = true, sideFrom = "md" }: { theme: HeroTheme; layout: "side" | "center" | "plain"; avoid: "left" | "center"; /** ambient floating shapes (off when a 3D world is in the hero) */ shapes?: boolean; /** width where words and art sit side by side (the homepage canvas starts at lg) */ sideFrom?: "md" | "lg" }) {
  return (
    <>
      <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(180deg,#000_20%,transparent_85%)]" />
      {/* the wrapper takes GSAP's scroll drift; the disc inside keeps its CSS grow-in (they never share a transform) */}
      <div aria-hidden data-hero-drift className="pointer-events-none absolute inset-0">
      <div data-hero-disc className={cn("absolute aspect-square rounded-full bg-[var(--hx-soft)]",
        layout === "side"
          ? cn("-right-[38%] bottom-[-8%] w-[115vw] sm:-right-[20%] sm:w-[85vw] lg:-right-[6%] lg:bottom-auto lg:top-[6%] lg:w-[min(52vw,760px)]", sideFrom === "md" && "md:-right-[16%] md:bottom-auto md:top-[10%] md:w-[64vw]")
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
      {shapes ? <HeroScene avoid={avoid} density={theme.density} motif={theme.motif} accent={ACCENTS[theme.accent].three} className={layout === "plain" ? "hidden lg:block" : undefined} /> : null}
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
export function HeroFrame({ page, layout = "side", children, className, tag = "section", style, shapes = true }: {
  page: string;
  /** side: art right of the words · center: art under centred words · plain: no art on phones */
  layout?: "side" | "center" | "plain";
  children: React.ReactNode;
  className?: string;
  tag?: "section" | "header";
  /** CMS layout name, for tests and styling hooks */
  style?: string;
  /** ambient 3D shapes behind the hero; off when the hero has its own 3D world */
  shapes?: boolean;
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
      // the words lift away a little slower than the page and soften (never below 40% — still readable)
      const copy = el.querySelector<HTMLElement>("[data-hero-copy]");
      if (copy) gsap.fromTo(copy, { y: 0, opacity: 1 }, { y: 70, opacity: 0.4, ease: "none", scrollTrigger: st });
      // paper clouds blow sideways, doodles turn
      el.querySelectorAll<HTMLElement>(".hero-cloud").forEach((c, i) => gsap.fromTo(c, { xPercent: 0 }, { xPercent: i % 2 ? 60 : -60, ease: "none", scrollTrigger: st }));
      el.querySelectorAll<HTMLElement>("[data-hero-doodle]").forEach((d, i) => gsap.fromTo(d, { rotation: 0 }, { rotation: i % 2 ? 40 : -40, ease: "none", scrollTrigger: st }));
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
      <HeroGround theme={theme} layout={layout} avoid={layout === "side" ? "left" : "center"} shapes={shapes} />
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
  compactArt,
}: {
  page: string;
  /** smaller 3D picture on phones, so the page's own content starts sooner (the clothing collection) */
  compactArt?: boolean;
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
  // 17 Dec 2026 (Jacq): image heroes replaced by each page's interactive 3D world. CMS photo/layout fields
  // are kept (older content stays valid) but the hero now always uses the "world" layout.
  void style;
  void imgs;
  const shape = "world";
  const center = false;

  const crumbLd = crumbs.length ? (
    <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ label: "Home", href: "/" }, ...crumbs].map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: abs(c.href) } : {}) })) }} />
  ) : null;

  const Words = (
    <div data-hero-copy className={cn("relative z-10 min-w-0", center ? "mx-auto max-w-3xl text-center" : "max-w-2xl")}>
      {eb ? <div data-ph style={ix(1)}><Eyebrow tone={ACCENTS[theme.accent].tone}>{eb}</Eyebrow></div> : null}
      <h1 className={cn("hero-title mt-4 font-display font-extrabold text-ink text-balance", center && "mx-auto")}>
        <SplitWords hero text={t} mark="squiggle" />
      </h1>
      {intr ? <p data-ph style={ix(2)} className={cn("mt-5 max-w-[34rem] text-lg leading-8 text-ink/70", center && "mx-auto")}>{intr}</p> : null}
      {children ? <div data-ph style={ix(4)} className={cn("mt-6", center && "flex flex-col items-center")}>{children}</div> : null}
    </div>
  );

  const Art = <HeroWorldArt page={page} className={cn("mx-auto aspect-[1/0.92] w-full md:mt-0 md:aspect-square md:max-w-none lg:max-w-[600px]", compactArt ? "mt-2 max-w-[230px] sm:max-w-[300px]" : "mt-6 max-w-[360px] sm:max-w-[420px]")} />;

  return (
    <HeroFrame page={page} layout="side" style={shape} className={className} shapes={false}>
      <Container className="relative flex flex-col pb-14 pt-5 sm:pb-28 sm:pt-7 md:min-h-[clamp(440px,48svh,560px)] lg:min-h-[clamp(560px,74svh,700px)] lg:pb-24">
        {crumbLd}
        {crumbs.length && !noCrumbs ? <HeroCrumbs crumbs={crumbs} /> : null}
        <div className={cn("relative flex flex-1 flex-col justify-center pt-4 sm:pt-6",
          !center && "md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center md:gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12",
          )}>
          {Words}
          {Art}
        </div>
      </Container>
    </HeroFrame>
  );
}

/**
 * The short hero for working pages (checkout, order tracking) and for pages that can't be found: same ground, crumbs, type and
 * wave as every other page, with one of the mascots beside the words and the page's own content close underneath.
 */
export function SmallHero({ page, crumbs, eyebrow, title, intro, mascot, pose = "main", children }: {
  page: string;
  crumbs?: Array<{ href: string; label: string }>;
  eyebrow?: string;
  title: string;
  intro?: string;
  mascot: CrewId;
  pose?: CrewPose;
  children?: React.ReactNode;
}) {
  const theme = heroTheme(page);
  return (
    <HeroFrame page={page} layout="plain" style="small" shapes={false}>
      <Container className="relative pb-14 pt-5 sm:pb-24 sm:pt-7">
        {crumbs?.length ? <HeroCrumbs crumbs={crumbs} /> : null}
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:gap-10 md:min-h-[250px]">
          <div data-hero-copy className="relative z-10 min-w-0 max-w-2xl">
            {eyebrow ? <div data-ph style={ix(1)}><Eyebrow tone={ACCENTS[theme.accent].tone}>{eyebrow}</Eyebrow></div> : null}
            <h1 className="hero-title-sm mt-3 font-display font-extrabold text-balance"><SplitWords hero text={title} mark="squiggle" /></h1>
            {intro ? <p data-ph style={ix(2)} className="mt-4 max-w-[34rem] text-base leading-7 text-ink/70 sm:text-lg sm:leading-8">{intro}</p> : null}
          </div>
          <div data-hero-art className="lg:mr-16"><PresbyMascot id={mascot} pose={pose} size={300} alt="" move="bob" eager className="!h-[150px] sm:!h-[230px] md:!h-[270px]" /></div>
        </div>
        {children ? <div data-ph style={ix(4)} className="relative z-10 mt-5 flex flex-wrap gap-3">{children}</div> : null}
      </Container>
    </HeroFrame>
  );
}

/** A page's hero while its content is on the way: the real ground, crumbs and height, so nothing jumps when it arrives. */
export function HeroLoading({ page, label = "Loading…" }: { page: string; label?: string }) {
  return (
    <div className="min-h-[100svh]">
      <HeroFrame page={page} layout="side" style="loading" shapes={false}>
        <Container className="relative pb-14 pt-5 sm:pb-36 sm:pt-7 md:pb-28">
          <div className="mt-15 grid items-center gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:min-h-[420px]">
            <div role="status" aria-busy="true">
              <span className="sr-only">{label}</span>
              <div aria-hidden className="grid animate-pulse gap-4"><span className="h-12 w-4/5 rounded-2xl bg-ink/10" /><span className="h-5 w-full max-w-md rounded-full bg-ink/10" /><span className="h-5 w-3/5 rounded-full bg-ink/10" /></div>
            </div>
          </div>
        </Container>
      </HeroFrame>
    </div>
  );
}
