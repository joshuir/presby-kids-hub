"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
function Sticker({ kind, className }: { kind: "sun" | "star" | "heart" | "spark"; className?: string }) {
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

/**
 * Page hero, editable per page in the CMS (Website → Page heroes). The words never sit on top of a
 * photo and there are no buttons — strong imagery, playful layouts and gentle motion instead.
 *  - poster:  big lettering left, the main photo in an arched window right, stickers and polaroids
 *  - scatter: centred words with polaroid photos floating around them
 *  - strip:   words, then a fan of tilted photos that spreads as you scroll
 *  - plain:   words only, with the floating 3D shapes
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
  const s = useSettings();
  const heroes = useContent("heroes");
  const seed = seedHeroes.find((h) => h.id === page);
  const h: Partial<HeroDoc> = heroes?.find((x) => x.id === page) ?? (heroes === null ? seed ?? {} : seed ?? {});
  const t = h.title || title || "";
  const eb = h.eyebrow || eyebrow;
  const intr = h.intro || intro;
  const imgs = [h.image || image, ...(h.images ?? [])].filter(Boolean) as string[];
  const style = heroStyle(h.style as string, imgs.length > 0);
  const navCrumbs = useCrumbs(crumb);
  const crumbs = navCrumbs.length ? navCrumbs : PAGE_LABEL[page] ? [{ href: "", label: PAGE_LABEL[page] }] : navCrumbs;
  const ref = useRef<HTMLElement>(null);
  const artRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const level = motionLevel(s.animationLevel);
    if (level === "off") return;
    // Entrance animations are pure CSS (globals.css, "Hero entrances") so they start with the first
    // paint; running them from JS after hydration hid an already-visible hero and caused a blink.
    // mouse parallax on the photo stack
    const art = artRef.current;
    let off = () => {};
    if (art && level === "full" && window.matchMedia("(pointer: fine)").matches) {
      const layers = Array.from(art.querySelectorAll<HTMLElement>("[data-depth]"));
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
      off = () => el.removeEventListener("pointermove", move);
    }
    // scrolling away: the collage drifts up slower than the page (starts at 0, so nothing jumps on load)
    let st: ScrollTrigger | undefined;
    const drift = art;
    if (drift && level === "full" && fxOn(s, "fxParallax")) {
      const tw = gsap.fromTo(drift, { yPercent: 0 }, {
        yPercent: 14, ease: "none",
        scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: 0.5 },
      });
      st = tw.scrollTrigger;
    }
    // strip: the fan of photos opens out a little as you scroll
    let st2: ScrollTrigger | undefined;
    const fan = Array.from(el.querySelectorAll<HTMLElement>("[data-fan]"));
    if (fan.length && level === "full") {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: 0.6 } });
      fan.forEach((f) => {
        const d = parseFloat(f.dataset.fan || "0");
        tl.to(f, { x: d * 26, y: -Math.abs(d) * 6, rotation: d * 2.5, ease: "none" }, 0);
      });
      st2 = tl.scrollTrigger;
    }
    return () => {
      off();
      st?.kill();
      st2?.kill();
      fan.forEach((f) => gsap.set(f, { clearProps: "transform" }));
      if (drift) gsap.set(drift, { clearProps: "transform" });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, style, s.animationLevel, (s as unknown as Record<string, string>).fxParallax]);

  const Title = (
    <h1 className={cn("font-display font-extrabold leading-[0.95] tracking-tight text-ink text-balance", style === "poster" ? "text-[2.9rem] sm:text-7xl lg:text-[6.1rem]" : "text-[2.7rem] sm:text-6xl lg:text-[5.4rem]")}>
      <SplitWords hero text={t} mark="squiggle" />
    </h1>
  );

  const crumbLd = crumbs.length ? (
    <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ label: "Home", href: "/" }, ...crumbs].map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: abs(c.href) } : {}) })) }} />
  ) : null;
  const Crumbs = crumbs.length && !noCrumbs ? (
    <nav aria-label="Breadcrumb" data-ph style={ix(0)} className={cn("mb-5 flex flex-wrap items-center gap-1 text-sm font-bold text-ink/60", style !== "poster" && style !== "plain" && "justify-center")}>
      <Link href="/" className="inline-flex items-center gap-1 rounded-full px-1 hover:text-blueBrand-600">
        <Home className="h-3.5 w-3.5" aria-hidden /> Home
      </Link>
      {crumbs.map((c, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden />
          {c.href && i < crumbs.length - 1 ? (
            <Link href={c.href} className="hover:text-blueBrand-600">{c.label}</Link>
          ) : (
            <span aria-current="page" className="text-ink">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  ) : null;

  const center = style === "scatter" || style === "strip";
  const Words = (
    <div className={cn("relative z-10", center && "mx-auto max-w-3xl text-center")}>
      {crumbLd}
      {Crumbs}
      {eb ? <div data-ph style={ix(1)}><Eyebrow>{eb}</Eyebrow></div> : null}
      <div className="mt-4">{Title}</div>
      {intr ? <p data-ph style={ix(2)} className={cn("mt-5 max-w-xl text-lg leading-8 text-ink/70", center && "mx-auto")}>{intr}</p> : null}
      {children ? <div data-ph style={ix(4)} className={cn("mt-6", center && "flex justify-center")}>{children}</div> : null}
    </div>
  );
  const Backdrop = (
    <>
      <div aria-hidden className="dot-grid absolute inset-0 [mask-image:linear-gradient(180deg,#000_25%,transparent)]" />
      <div aria-hidden className="absolute -right-24 top-0 h-96 w-96 rounded-full bg-blueBrand-200/40 blur-3xl" />
      <div aria-hidden className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-sun/25 blur-3xl" />
    </>
  );
  const Wave = (
    <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-8 w-full text-cream sm:h-14">
      <path d="M0 48 C 240 92 480 6 720 34 C 960 62 1200 12 1440 40 L1440 80 L0 80 Z" fill="currentColor" />
    </svg>
  );

  // ---- poster: big lettering + an arched photo window
  if (style === "poster" && imgs.length) {
    return (
      <section ref={ref} data-hero-style="poster" className={cn("relative overflow-hidden bg-gradient-to-b from-sky-soft/60 to-cream pb-10 sm:pb-16", className)}>
        {Backdrop}
        <HeroScene avoid="left" density={0.8} />
        <Container className="relative grid items-center gap-10 pt-8 sm:pt-12 lg:grid-cols-[1.1fr_1fr]">
          {Words}
          <div ref={artRef} className="relative mx-auto w-[80%] max-w-[460px] sm:w-full lg:max-w-[500px]" >
            <div data-depth="12" className="relative" aria-hidden>
              <div data-hero-img style={ix(0, 0)} className="overflow-hidden rounded-t-[999px] rounded-b-[2.2rem] border-[6px] border-white bg-white shadow-[0_40px_80px_-30px_rgba(11,21,48,.5)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sized(imgs[0], 1000, 1200)} alt="" fetchPriority="high" decoding="async" className="aspect-[5/6] w-full object-cover" />
              </div>
            </div>
            {imgs[1] ? <div data-depth="-20" className="absolute -left-6 bottom-[8%] w-[34%] sm:-left-12"><Polaroid src={imgs[1]} i={1} r={-8} className="-rotate-[8deg]" /></div> : null}
            {imgs[2] ? <div data-depth="24" className="absolute -right-4 top-[42%] w-[30%] sm:-right-10"><Polaroid src={imgs[2]} i={2} r={7} className="rotate-[7deg]" /></div> : null}
            <div data-depth="-14"><Sticker kind="sun" className="cm-spin-slow -right-3 -top-4 h-20 w-20 sm:h-24 sm:w-24" /></div>
            <div data-depth="18"><Sticker kind="star" className="cm-bob -left-4 top-[18%] h-12 w-12 sm:h-14 sm:w-14" /></div>
            <div data-depth="10"><Sticker kind="heart" className="cm-bob bottom-[-4%] right-[18%] h-11 w-11 [animation-delay:-1.2s]" /></div>
          </div>
        </Container>
        {Wave}
      </section>
    );
  }

  // ---- scatter: centred words, polaroids floating around
  if (style === "scatter" && imgs.length) {
    const spots = [
      "lg:left-[1%] lg:top-[10%] lg:w-[15%] lg:-rotate-[9deg]",
      "lg:right-[2%] lg:top-[6%] lg:w-[14%] lg:rotate-[8deg]",
      "lg:left-[7%] lg:bottom-[2%] lg:w-[12%] lg:rotate-[6deg]",
      "lg:right-[8%] lg:bottom-[0%] lg:w-[13%] lg:-rotate-[6deg]",
    ];
    const rot = [-9, 8, 6, -6];
    return (
      <section ref={ref} data-hero-style="scatter" className={cn("relative overflow-hidden bg-gradient-to-b from-sun-soft/50 to-cream pb-8 sm:pb-14", className)}>
        {Backdrop}
        <HeroScene avoid="center" />
        <Container className="relative pt-8 sm:pt-14 lg:min-h-[500px] lg:pb-28 lg:pt-20">
          {Words}
          <div ref={artRef} aria-hidden className="no-scrollbar mt-10 flex justify-center gap-3 lg:contents">
            {imgs.slice(0, 4).map((src, i) => (
              <div key={src + i} data-depth={String([16, -20, 22, -14][i])} className={cn("w-[28%] max-w-[150px] shrink-0 lg:absolute lg:max-w-none", spots[i], i % 2 ? "rotate-[5deg]" : "-rotate-[5deg]", i > 2 && "hidden sm:block")}>
                <Polaroid src={src} i={i} r={rot[i]} />
              </div>
            ))}
            <Sticker kind="spark" className="cm-bob hidden lg:block left-[22%] top-[14%] h-10 w-10" />
            <Sticker kind="star" className="cm-spin-slow hidden lg:block right-[21%] bottom-[16%] h-12 w-12" />
          </div>
        </Container>
        {Wave}
      </section>
    );
  }

  // ---- strip: words, then a fan of tilted photos
  if (style === "strip" && imgs.length) {
    const fan = imgs.slice(0, 5);
    const mid = (fan.length - 1) / 2;
    return (
      <section ref={ref} data-hero-style="strip" className={cn("relative overflow-hidden bg-gradient-to-b from-[#DCFCE7]/60 to-cream pb-10 sm:pb-16", className)}>
        {Backdrop}
        <HeroScene avoid="center" density={0.7} />
        <Container className="relative pt-8 sm:pt-14">
          {Words}
          <div ref={artRef} aria-hidden data-hero-fan className="relative mx-auto mt-10 flex max-w-5xl items-end justify-center sm:mt-14">
            {fan.map((src, i) => {
              const d = i - mid;
              return (
                <div key={src + i} className={cn("relative w-[30%] max-w-[230px] shrink-0", Math.abs(d) > 1 && "hidden sm:block")} style={{ marginLeft: i ? "-4%" : 0, zIndex: 10 - Math.abs(Math.round(d)), transform: `translateY(${Math.abs(d) * 18}px) rotate(${d * 6}deg)` }}>
                  <div data-fan={d}><Polaroid src={src} i={i} r={d * 6} w={600} h={720} /></div>
                </div>
              );
            })}
          </div>
        </Container>
        {Wave}
      </section>
    );
  }

  // ---- plain
  return (
    <section ref={ref} data-hero-style="plain" className={cn("relative overflow-hidden pb-12 sm:pb-16", className)}>
      {Backdrop}
      <HeroScene avoid="left" density={0.6} />
      <Container className="relative pt-8 sm:pt-12">{Words}</Container>
    </section>
  );
}
