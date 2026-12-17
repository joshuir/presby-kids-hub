# CLAUDE.md — Children's Ministry, Presbyterian Church (Accra)

Working memory for this repository. **Every change goes in the log at the bottom, in the same commit.**
Owner: Jacq (IT Admin). Standing rule from Jacq: record all changes here; work on this site until told
to switch projects.

## The project

- Repo `joshuir/presby-kids-hub`. Vercel project **childrens-ministry-v3** (`prj_28CI7yTWZNMDcBikOjhni3hAP8xP`), git-connected:
  `main` → production; any other branch → preview deploy. Active branch: `about-merge`.
- Next.js 16 App Router with `output: "export"` (fully static), React 19, Tailwind v4, TypeScript.
- Data and CMS: Supabase project `mqmqgjynkocnvfwwhrof`, everything in the `cm.*` schema. Seed fallbacks in
  `src/lib/cms/seed/`. CMS at `/admin` (`src/components/admin/cms/`).
- Motion: GSAP 3.14 + ScrollTrigger, Lenis 1.3 (smooth scroll), Three.js 0.180 (hero 3D), framer-motion, Remotion (verse videos).
- Fonts: Bricolage Grotesque Variable (headings, `font-display`), Nunito Sans Variable (body). Self-hosted via @fontsource.
- Build: `npm ci && npm run build` (`next build --webpack`, output in `out/`). Lint: `npm run lint`. Types: `npx tsc --noEmit`.

## Rules that are not negotiable

Security and privacy (carried over from Jacq's standards on the CAHN site):
- Never create, type or send passwords in chat; never expose secrets, API keys, personal data or admin endpoints in public code.
  Only the Supabase publishable (anon) key may reach the browser; Row Level Security does the protecting.
- Don't rely on hiding buttons — enforce permissions in RLS policies and in routing.
- Private records and unpublished content (`status` ≠ `published`) never appear on public pages or in search.
- No invented analytics or metrics. Label data as live, delayed, unavailable or estimated.
- Payments/orders stay demo only. Deletes need Jacq's confirmation; prefer `status = 'draft'`.
- No test accounts on production. Children's photos: group photos with consent only.

Design principles (the same standard as the CAHN website):
- **Mobile-first.** Verify at 320, 390, 768, 1024 and 1440 with screenshots before calling a visual change done.
- **Tokens, not one-off values.** Colours live in `@theme` in `src/app/globals.css` (ink `#0B1530`, cream `#FBFAF7`,
  sun `#FFC53D`, coral `#FF7A59`, mint `#22C55E`, blueBrand 50–900). Fluid type with `clamp()` anchored 390 → 1440.
- **Media** always has `aspect-ratio` or width/height. LCP image eager with `fetchPriority="high"`; the rest lazy.
- **Accessibility:** WCAG 2.2 AA, one `h1` per page, 44px tap targets, visible focus, real labels, `aria-hidden` on decoration.
- **Motion:** honour `prefers-reduced-motion` and the CMS animation level (`motionLevel()` → full / reduced / off).
  Never start real content at opacity 0 from JavaScript — entrances are CSS keyframes with `backwards` fill, so content
  can't be stranded if a script stops. GSAP may move decoration and scrub on scroll only.
- **Three.js** only on full motion, with WebGL, without Save-Data; lazy `import("three")` after idle; pause off-screen and
  on hidden tabs; dispose the context on unmount; cap pixel ratio; fewer shapes on phones.
- Every page reads as one system: one button style, one card style, one hero language (below), one icon family (lucide).

## Hero system (all pages)

One design language, page-specific accents. Files:
- `src/lib/heroTheme.ts` — per page: accent (`blue` / `sun` / `coral` / `mint`), 3D motif (`stars`, `hearts`, `bubbles`,
  `rings`, `mixed`), sticker and 3D density. Change a page's look here.
- `src/components/site/PageHero.tsx`
  - `HeroFrame` — the shell: accent CSS vars (`--hx`, `--hx-soft`, `--hx-ink`), `HeroGround` (dot grid, flat accent disc
    with dashed ring, `HeroScene`), `HeroWave`, and the GSAP layer (pointer parallax on `[data-depth]`, scroll drift of
    `[data-hero-art]` and `[data-hero-drift]`, the strip fan opening). Used directly by ClassPage and LessonPage.
  - `HeroCrumbs` — breadcrumb, always top-left, 44px targets, plus BreadcrumbList JSON-LD.
  - `PageHero` — CMS-driven words and photos (Website → Page heroes). Layouts kept compatible with the CMS editor:
    `poster` (arched photo right), `scatter` (centred words, floating polaroids), `strip` (centred words, photo fan),
    `plain` (no photos: the page's sticker on the disc; phones get a smaller disc top-right).
- `src/components/home/Hero.tsx` — homepage hero keeps its own CMS layout but sits on the same `HeroGround` + `HeroWave`.
- CSS (`globals.css`, "Page heroes"): `.hero-title` = `clamp(2.5rem, 1.55rem + 4.1vw, 5.25rem)` (40px → 84px),
  `.hero-title-sm` for detail pages; accent squiggle under the highlighted `*word*`; disc grow-in keyframe `hero-disc`.
- The disc's CSS grow-in uses the `scale` property and the scroll drift is on its wrapper — GSAP 3.14 folds CSS
  `scale` into its own transform, so the two must never be on the same element.

## Smooth scrolling (Lenis)

`src/components/motion/SmoothScroll.tsx`, mounted in `src/app/layout.tsx`. Driven by `gsap.ticker`, with
`lenis.on("scroll", ScrollTrigger.update)`. On only for mouse/trackpad, full motion, outside `/admin`, and CMS → Site
settings → "Smooth scrolling" ≠ no (`fxSmooth`). Stops whenever something sets `body.style.overflow = "hidden"`
(menu, cart drawer, sheets, comments); nested scroll areas and `[data-lenis-prevent]`, dialogs scroll natively.

## Checking work

- Screenshot script used for the hero round: serves `out/` locally, swaps blocked photo hosts for `/og.jpg`, pre-sets
  the cookie choice (`localStorage["cm-consent"]`) and records h1 count, overflow, 3D canvas and page errors per width.
  The cloud sandbox can't reach Supabase or Unsplash, so data-driven pages (class/lesson/collection/games) must be
  checked on the Vercel preview.
- Before pushing: `npx tsc --noEmit`, `npm run lint`, `npm run build`.

## Vercel projects

- `childrens-ministry-v3` — this site (keep).
- `childrens-ministry-website` (`prj_LfBCUiykAYNybIjhVnTpY7eJBzHv`) — older copy, last deployed October 2026, no git link.
  Jacq asked for it to be removed (17 Dec 2026); deletion is irreversible, so it's done by Jacq from the Vercel dashboard.

## Change log

| Date | Change |
|---|---|
| 2026-12-17 | **Hero redesign across every page.** Mobbin research (Maxima Therapy, Duolingo, Yellowbird, Headspace: big confident type on flat colour, wave dividers, line-art accents). New `heroTheme.ts` (per-page accent / motif / sticker); `PageHero` rebuilt on a shared `HeroFrame` (accent disc + dashed ring, dot grid, wave on every layout, breadcrumb always top-left, one title scale, accent eyebrow and squiggle, consistent heights `lg:min-h-[clamp(560px,74svh,700px)]`); ClassPage, LessonPage and the homepage hero moved onto the same frame. `HeroScene` gains `motif` and `accent`, skips Save-Data and missing WebGL. Lenis smooth scroll added (`SmoothScroll.tsx`, CMS switch `fxSmooth`). Verified 320/390/768/1024/1440: one h1, no sideways scroll, no page errors, 3D off under reduced motion, Lenis on for mouse, off for touch and reduced motion, pauses on scroll locks. CLAUDE.md created. |
