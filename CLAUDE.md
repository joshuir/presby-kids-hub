# CLAUDE.md — Children's Ministry, Presbyterian Church (Accra)

Working memory for this repository. **Every change goes in the log at the bottom, in the same commit.**
Owner: Jacq (IT Admin). Standing rule from Jacq: record all changes here; work on this site until told
to switch projects.

## The project

- Repo `joshuir/presby-kids-hub`. Vercel project **presby-redesign** (renamed from `childrens-ministry-v3` on 18 Dec 2026,
  same project id `prj_28CI7yTWZNMDcBikOjhni3hAP8xP`, team
  `team_QrnAOCtiKnDjcZdWs9cAP6z1` / `josh-mens-projects`), git-connected: `main` → production; any other branch → preview.
  Active branch: `about-merge`.
- **Official address: https://presby-redesign.vercel.app** (Jacq, 18 Dec 2026: "use Presby-Redesign on Vercel as the
  official domain/project name"). It is a branch domain on `about-merge`, so it always serves the newest build of the
  redesign while `main`/production stays untouched; when Jacq approves the merge, remove the branch link so it serves
  production. `presbykids.vercel.app` and `childrens-ministry-v3.vercel.app` are still attached to production (the
  29 Oct build); they can be redirected or removed in Vercel → Domains. Supabase Auth URL configuration must list
  the official address (Site URL + `https://presby-redesign.vercel.app/**`). The code's
  canonical address is `SITE_URL` in `src/lib/seo.ts` (override with env `NEXT_PUBLIC_SITE_URL` for a custom domain);
  it feeds metadataBase, canonical/OG URLs, JSON-LD, sitemap.xml and robots.txt.
- **Production is behind.** `main` is still at `a36ab43` (29 Oct). Everything from the CMS redesign onwards lives only on
  `about-merge` previews until Jacq approves merging `about-merge` into `main`.
- Next.js 16 App Router with `output: "export"` (fully static), React 19, Tailwind v4, TypeScript.
- Data and CMS: Supabase project `mqmqgjynkocnvfwwhrof`, everything in the `cm.*` schema. Seed fallbacks in
  `src/lib/cms/seed/`. CMS at `/admin` (`src/components/admin/cms/`).
- **Build snapshot (no content swaps on load):** every production build (`next.config.ts`, so also Vercel's own `next build`) runs `scripts/snapshot.mjs`, which saves the
  live public content (settings, classes, teachers, products, mascots, faqs… — never lessons/events/posts, they depend on
  the date) to `src/lib/cms/snapshot.json`, plus a `starter` list of collections with nothing saved yet (built-in starter
  content). `useContent` and the settings provider start from it (`src/lib/cms/snapshot.ts`), so the static HTML already
  shows the live text and layout; the live fetch re-renders only on a real change (`sameContent`). If the database can't
  be reached during the build, the committed snapshot is kept. CMS edits show on the next deploy's first paint (until
  then they arrive after load as before).
- **Boot script** (`layout.tsx` `BOOT`, runs before first paint): sets `html[data-motion]` and `html[data-3d]` from the
  build settings; `data-buttons` / `data-radius` are on `<html>` from the server.
- Motion: GSAP 3.14 + ScrollTrigger, Lenis 1.3 (smooth scroll), Three.js 0.180 (hero 3D), framer-motion, Remotion (verse videos).
- Fonts: Bricolage Grotesque Variable (headings, `font-display`), Nunito Sans Variable (body). Self-hosted via @fontsource.
- Build: `npm ci && npm run build` (`next build --webpack`, output in `out/`). Lint: `npm run lint`. Types: `npx tsc --noEmit`.

## Feature inventory (from every preview round — don't drop any of these)

Earlier v2 site (`childrens-ministry-website`, Oct 2026) set the brief: Presbyterian crest and name, blue/black/white
palette with yellow and orange accents only (Jacq rejected greens/purples as *brand* colours; mint stays a small
accent), self-hosted fonts, nine classes (Beginners 1–2, Primary 1–3, Juniors, Seniors 1–2), safeguarding first
(no child accounts, moderated comments, no personal details in posts, consent on uploads).

v3 rounds on this repo (commit → preview):
- `6f4837d` 29 Oct — v3 redesign: gallery rail, team portraits, history, page heroes, motion, shop, mascots, comments, calendar sync (iCal).
- `aaad52c` — About holds vision & mission, team roster, history timeline (download), achievements; `/about/team/` and
  `/about/history/` forward to the sections (keeping `?teacher=`).
- `e81ec21` — mobile flicker fix: no ScrollTrigger refresh loop, `ignoreMobileResize`, CSS hero entrances (never JS).
- `7ad63cf` — custom cursor with labels, card spotlight, menu text shuffle, page fade after first page; every effect
  switchable in CMS; reduced motion = gentle fades; navy footer and featured-lesson band; gallery two auto-moving strips
  (no play/pause), category dropdown and search; clothing photos per colour; navigation simplified.
- `f03c75e` — clothing shop (search, filters, size/colour, front/back, stock, size guide, bag, checkout delivery or
  collection, Paystack/Flutterwave **test mode only**, order lookup, CMS Orders); 640 rewritten Bible questions; dropdowns
  replace chip rows.
- `7804657` — games arcade (Quick-fire 60, Memory match, Verse builder, XP leaderboard; "Let's play!" always works);
  Contact cards with tel / wa.me / mailto / Maps; no hero CTAs on Contact.
- `41d764c` — CMS shell (grouped sidebar, Cmd/Ctrl+K, dashboard), theme & fonts with live preview, navigation and mega-menu
  builder, footer editor (wordmark trail, hover effects), page layouts (reorder/hide/insert blocks), custom pages
  `/p/?s=slug`, editable site text and images, media library, bulk actions, scheduling.
- `4c4ef65`, `c820d31` — home hero: only the rotating word types (Know/Love/Live); drag-and-drop hero layout editor.
- `9734897` — CMS Social media (12 networks, link cleaning, Test button); Contact "Follow us"; resizable live preview.
- `723ad44` — sub-admins sign in with a username; main admin creates/deactivates/removes them (owner-only `cm-staff` function).
- `5d90cf1` 2 Nov — page heroes v1 (poster/scatter/strip/plain, no buttons, no text on photos); home hero dove sticker;
  lessons: main thrust, objectives, full lesson, hymns, story video, flyer; families see only the current lesson (database
  rule), older lessons need teacher/admin sign-in; Remotion memory-verse video; Resource vault (public/teachers/admins,
  signed links); cookie banner + Consent Mode v2, GA4/GTM only after consent; SEO (canonical, OG, JSON-LD, sitemap,
  robots, Search Console); CSP and security headers; upload checks; vault private by default.
- `f2d10b2` — CSP allows the Vercel preview toolbar.
- `5d53c81` 17 Dec — hero system v2 + Lenis (see sections below).
- `c3a03e1` 17 Dec — short domain, hero page words, QA fixes, clean lint.
- `b09de48` 17 Dec — children's elements in every hero except home.
- 17 Dec — reference round (v2 Netlify site): daily play in the games, offline fallback, shop tap targets (see log).

Reference site **https://presbyterian-childrens-ministry.netlify.app** (the v2 build, Oct 2026). Studied 17 Dec:
nav Home/About/Classes/Games(`/learn`)/Events/Blog/Gallery/Contact + "Join Our Service"; homepage sections all already in
v3 (welcome, Sunday steps, class groups, calendar, featured lesson, posts, gallery, teachers, app promo, social, FAQ
filters, newsletter, visit). **No clothing shop** there — v3's collection is our own. Its games page (Pip the lamb,
Seeds→Fruit path, daily quiz, today's challenges, daily goal, hearts, anonymous age-group team league, 15 badges, age
settings) is the model for v3's daily play. Not adopted: its stats (2,500+ children, 40 teachers, 170 years) and staff
names — content Jacq must confirm before it goes on the site; the team league (needs a server total by age group).

Content still to come from the church (placeholders today): phone, email, address, social handles, teacher bios and
photos, real class photos. Don't invent replacements.

## Games (Kids Zone → Bible Games, `/games/`)

- `BibleQuest.tsx` shell: tabs Learn (unit path) / Arcade / Leaderboard / Badges; sidebar profile + `DailyPanel`.
- `DailyPlay.tsx`: `PipWelcome` (first visit, `localStorage cm_pip_hi`), `AgePicker` (Little learners 3–6 / Explorers
  7–9 / Champions 10–13 → daily quiz difficulty), `DailyPanel` (daily quiz +20 XP, 3 challenges rotating daily from
  `CHALLENGE_POOL`, daily goal 20/40/60 XP, streak, hearts), `DailyQuiz` (same 5 questions all day per age group),
  Arcade games `SpellGame` (Bible names from "Who…?" answers) and `StoryOrder` (Bible book order via `refOrder`).
- Progress events: games call `emitGameEvent(kind, n)` → window `cm:game-event` → BibleQuest updates `player.daily`.
- **Questions (28 Dec 2026):** 1,140 published, 43 stories. One fact = one question: before adding any, check that no other question in the story (or a related story) already
  asks it in other words. Write each so it makes sense alone (never “this story”, “after that”): the arcade shows no story title. Four choices, the answer not obviously the longest,
  a short explanation with the verse. Replacements have ids `q3-…`; keep the live collection and `seed/questions.json` the same.
- Everything is per device (`localStorage cm_player_v1`); the server only gets the leaderboard score. The leaderboard
  shows the first word of a nickname only. Story completion now counts only answers right first time (`rightIds`).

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
- **Motion:** the CMS decides (`motionLevel()` → full / reduced / off). Settings → "Visitors whose device asks for reduced
  motion" = **full** (Jacq, 18 Dec 2026: same animation on every device — his Windows PC has "Animation effects" off and was
  getting a stripped site). `gentle` / `off` bring the old behaviour back. Never call `matchMedia("(prefers-reduced-motion…")`
  directly: use `deviceWantsLessMotion()` / `motionLevel()`, and in CSS `html[data-motion="reduced"]`, never `@media (prefers-reduced-motion)`.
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
  - Big outlined page word (`word` in heroTheme: Faith, Learn, Gather, Joy, Play, Hello…) tucked under the wave,
    sliding sideways on scroll; hidden on phones and on short `plain` heroes.
  - Children's elements (`src/components/site/HeroKids.tsx`, research: Duolingo ABC, Superr, Figma): `HeroKidsGroup`
    (flat kids from `art/Illustrations.tsx` `Kid`, shirts in the page palette, pop up from behind the hill, bob, hop on
    hover; tablet/desktop only; sink on scroll via GSAP), `HeroDoodles` (crayon sparkles/arrow/heart that draw in; kept in
    the picture half or the side margins, skipped on `scatter`), `HeroClouds` (ink-outlined paper clouds drifting).
    All `aria-hidden`, CSS motion with `backwards` fill, still under reduced motion, hidden in print. Not on the homepage.
  - The wave takes the next section's colour from `--hero-next` (default cream; the collection sets `#EEEDE8`).
  - `PageHero` — CMS-driven words and photos (Website → Page heroes). Layouts kept compatible with the CMS editor:
    `poster` (arched photo right), `scatter` (centred words, floating polaroids), `strip` (centred words, photo fan),
    `plain` (no photos: the page's sticker on the disc; phones get a smaller disc top-right).
- `src/components/home/Hero.tsx` — homepage hero keeps its own CMS layout but sits on the same `HeroGround` + `HeroWave`.
- CSS (`globals.css`, "Page heroes"): `.hero-title` = `clamp(2.5rem, 1.55rem + 4.1vw, 5.25rem)` (40px → 84px),
  `.hero-title-sm` for detail pages; accent squiggle under the highlighted `*word*`; disc grow-in keyframe `hero-disc`.
- The disc's CSS grow-in uses the `scale` property and the scroll drift is on its wrapper — GSAP 3.14 folds CSS
  `scale` into its own transform, so the two must never be on the same element.

## 3D hero worlds (no photos in heroes)

Jacq, 17 Dec: "remove all existing image-based hero designs and replace them with immersive, fully animated 3D environments".
- `src/components/three/worlds.ts` — `buildWorld(key, {THREE, small})` returns `{root, parts, tick, caption}`. One toon-shaded
  world per page: home Noah's ark + rainbow + dove; about tree of faith (heart fruit, cross); classes ABC/GOD blocks, book,
  pencil; lesson open Bible + star; events gift, balloons, star; blog speech bubbles; gallery camera + orbiting photo frames;
  resources book stack + download arrow; games trophy, dice, bouncing lamb; contact envelope + orbiting paper plane;
  collection tee on a swinging hanger + cap; policy pages shield; anything else a heart.
- `src/components/three/HeroWorld.tsx` — lazy-loads three after idle; drag (mouse/touch, horizontal only on touch so the page
  still scrolls) rotates with momentum; tap a shape to make it bounce and spin (single tap = the non-drag alternative). **No Spin
  button** (Jacq, 18 Dec): a "Drag or tap me" cue shows once and hides after the first touch or 6.5 s. The world leans towards
  the mouse anywhere over the hero; scrolling turns and sinks it, its pieces drift apart and fast scrolling makes it wobble;
  renders on demand, pauses off-screen / hidden tab, disposes on unmount; DPR capped.
- Characters: the 3D lamb (`lamb()` in worlds.ts, games world) has a full face — eyes with pupils and shine, droopy ears with
  pink insides, muzzle, nostrils, smile, cheeks, wool tuft, tail, hooves — looks at the visitor, blinks and nods
  (`userData.eyes` / `userData.head`). The dove (`doveBird()`, home world) has eyes, an orange beak and an olive branch.
  `role="img"` labelled with the world's caption.
- **Never an empty hero (27 Dec 2026).** Each world's own picture (`public/heroes/<world>.webp`, `-s` for phones) is in the HTML from the
  first paint; the live 3D opens in the same pose and fades in over it. The picture stays (or comes back) if the 3D file is slow or
  fails, WebGL is missing, the device drops the graphics context, motion is off, Save-Data is on or the CMS switches 3D off.
  **After changing a world, its light or camera run `node scripts/hero-stills/run.mjs [world]`.** `worldMap.ts` = page → world;
  `stage.ts` = shared camera and light. Worlds use a seeded random so picture and 3D match; flat shapes `sway`, they never spin edge-on.
- `/mascots/` = seven of the twelve on a stage (`crew`), Watch & learn = `film`.
- `SmallHero` (short, with a mascot): checkout, order tracking, lesson/class/page not found, previous lesson. `HeroLoading` holds a
  page's hero while its content loads. **Every page has a `[data-hero]`.**
- A page opened from a link starts at the top (`SmoothScroll.tsx` + `data-scroll-behavior` on `<html>`); Back/Forward keep their place. Camera z 11.6 (13.5 on narrow boxes).
- `PageHero` uses the world on every layout (CMS hero photos are kept in the data but no longer shown — the CMS fields say so);
  the home hero's image slot is `HeroWorld world="home" hint="compact"` (round Spin button, so it never collides with the chips).
- `HeroWorldArt` (PageHero.tsx) = the world with its picture; also used by the class page (when there's no current lesson) and the
  lesson page (open Bible). Words and world sit side by side from **md (768px)**; phones stack them.
  `HeroGround sideFrom="lg"` keeps the homepage disc stacked until its desktop canvas starts.
- 3D runs on **full motion only**; otherwise the still picture shows. Resizes redraw in the same frame (setSize clears the canvas).
- Page transitions: `src/components/motion/PageCurtain.tsx` — internal link clicks open a circle in the destination page's
  accent from the click point (white heart), then navigate; lifts on arrival (2 s safety). Full motion + CMS fxPageFade only;
  `data-no-curtain` opts a link out.

## Scroll and pointer motion everywhere

- Page heroes (HeroFrame GSAP layer): words (`[data-hero-copy]`, also on class and lesson pages) lift away slower than the page
  and soften to 40% (never lower), clouds blow sideways, doodles (`[data-hero-doodle]`) turn, kids sink, the outlined word slides.
- Homepage hero (`Hero.tsx`): words lift off, dove sticker / sun / classes and teachers chips scatter outwards on scroll; on
  desktop the chips follow the mouse at different depths using the CSS `translate` property (so it never fights GSAP transforms).
- `MotionDirector` automatic layer (full motion + CMS parallax): cover photos in clipped frames drift inside them
  (`main img.object-cover`, scale 1.1, ±4%), and `main h2` headings glide up into place. Transform only — nothing is hidden.
  Opt out with `data-no-drift` (gallery rail and shop showcase already do: they move on their own).

## 3D mascots (Three.js + GSAP, live everywhere)

Jacq, 21 Dec 2026: "Three.js only", "everything live 3D", colour detection "AI (Claude)".
- **Redesigned 27 Dec 2026** (Jacq: "unfinished, inconsistent, visually awkward"). Shapes are sculpted, not stacked balls:
  - `sculpt.ts` — blobs that melt together (signed distance fields) → one smooth mesh; markings stored as distances so edges
    stay crisp; soft contact shadows baked in. Shapes don't depend on colour and are cached and shared.
  - `characters.ts` — one design per kind (`DESIGNS`): proportions, face, ears, tail, texture and a `trait`. Shared identity:
    big low-set eyes, blush, plush skin, blue Sunday-school scarf with a yellow heart (yellow scarf on blue friends; a badge
    on whale, fish and bee).
  - `look.ts` — skin and eye shaders. Mouth, brows and blush are painted on the skin from numbers (`rig.face`), so GSAP
    glides between expressions; eyelids, winks and tummy line work are drawn in the shader too.
  - `build.ts` — hangs the parts on joints (`idle` per frame, `act` for GSAP), measures where eyes, hats and scarf go.
  - `signature.ts` — one habit per character (Leo roars, Ollie nudges his glasses, Tobi hides…), played now and then and on tap.
  - `palette.ts` — kinds, colours, `isStarter`; refined shades replace the starter colours only while they are unchanged in the CMS.
  - Still pictures `public/mascots/<kind>-<mood>.webp` are made by `scripts/mascot-stills/run.mjs`: **re-run it after changing a
    character.** The heroes' lamb (games) and dove (home) are the same characters (`friend()` in worlds.ts).
- `stage.ts` — ONE shared WebGLRenderer draws every mascot tile (viewport + scissor, then `drawImage` into each tile's
  own 2D canvas), so 19 live tiles cost one WebGL context. Per-tile fps (interactive 40, big 30, tiles 20, 60 while
  touched), IntersectionObserver culling, renderer disposed 4 s after the last tile, context loss → drawings.
- `Mascot3D.tsx` — moods (idle/happy/cheer/sad/think/wave via GSAP timelines), breathing, blinking, eyes and head follow
  the pointer anywhere, tail wag, ear twitch, bee wings, joey bob. Tap = one of four reactions. `interactive` (big
  mascots in the games, CMS preview): press the body to pick it up (arms up, "o" mouth, legs dangle, stays in its frame),
  drop = bounce + happy hop, wanders back to centre; press beside it to spin with inertia; double-click resets;
  keyboard ←/→ spin, Enter/Space react, Esc reset. Framing measured from the model's box. A CMS `.glb` (`model3d`)
  replaces the built-in rig (animations named idle/happy/… are played per mood).
- `Buddy` (games/Mascot.tsx) chooses 3D vs the SVG drawing (`BuddySvg`): 3D when Settings → "Mascots in live 3D" ≠ off,
  motion level full, no Save-Data, and not a phone with "3D mascots on phones" = 2d. The still picture shows until the first
  3D frame and stays if WebGL fails (own colours or outfits without 3D: the recolourable SVG drawing). `mascot3dProps(doc)` passes the CMS per-mascot settings.
- CMS: mascot editor has a live preview (game size / picker tile, every mood, 3D next to the drawing) and fields
  3D liveliness, drag on/off, size %, own model (.glb). Site settings: mascot3d, mascot3dPhones, mascot3dQuality, mascotDrag.
- GLB uploads: client checks the `glTF` magic bytes and sends `model/gltf-binary`; the media bucket must allow that type —
  migration `20261221_cm_media_glb.sql` (**pending Jacq's approval**).

## The 12 Children's Service mascots (pictures)

Jacq, 27 Dec 2026: 12 animals from his mascot sheet, each separate and reusable, CAHN attire removed, Children's Service attire on.
Bear, lion, fish, crocodile, lamb, bee, whale, giraffe, crow, kangaroo, squirrel, butterfly.
- `src/lib/presbyMascots.ts` — the list (`CREW`), the 14 pictures per animal (`CREW_POSES`), `crewSrc(id, pose)`, `crewAvatar(id)`.
  Files: `public/presby-mascots/<id>/<id>-<pose>.webp` (640×800, transparent) and `<id>-avatar.webp` (256×256).
- `<PresbyMascot id pose size move />` and `<PresbyAvatar id size />` (`src/components/mascots/PresbyMascot.tsx`): use these anywhere.
- `main` = the original illustration, cut out and re-dressed. Every other picture is rendered from that animal's own 3D model
  (Blender), built to match; it is a close likeness, not the same drawing. Kit: white tee with the **La Bethel crest** (Site
  settings logo, original artwork, never redrawn or upscaled), blue / yellow / red trim, trainers. No CAHN mark or green kit.
- Made by `scripts/presby-mascots/` (README there). Full-size PNGs and `.glb` models are not in the repo; Jacq has the folders.
- `/mascots/` — choose an animal, see all its pictures, "Make this my mascot". Games: the setup screen offers the 12 first
  (all open), then the older 3D friends (colours, outfits, XP unlocks). Saved as `player.crew` (or `cm_crew` before there is a
  player); mood → picture in `CREW_MOOD` (`games/Mascot.tsx`). Also in the CMS profile as avatars (saving waits for the
  community migration, which now accepts these paths).
- **Where they are** (Jacq, 27 Dec: "add it to the website, all the mascots"): homepage "Our mascots" line-up of all twelve
  (`CrewLineup`, section id `mascots`, words in Site text, order/visibility in Page layouts) · games badges (`BADGE_CREW`, all 12) ·
  leaderboard pictures · lamb = games welcome · lion = default coach for videos and memory verses · kangaroo = every loading note ·
  crow = no events · squirrel = empty bag · bear = form sent · bee = newsletter · giraffe = homepage questions · fish = page not
  found (`app/not-found.tsx`). `CrewNote` = a message with a mascot beside it.

## Hero worlds: pick up and drop

`HeroWorld.tsx`: a press on a piece (mouse) or a sideways drag that starts on a piece (touch; vertical still scrolls)
lifts it (scale 1.14) and moves it on a plane facing the camera; release drops it with a squash and bounce. Moved pieces
drift home after 9 s quiet. Drag on empty space still spins the world; a tap still bounces a piece. Per page (CMS →
Page heroes): `world3d` on/off, `worldGrab` yes/no, `worldPhones` 3d/still, `worldScale` %.

## Clothing: availability, sale, colours

- `availability` available / sale / sold, `promoLabel`, `detectedColors` on products. `price` is always what the
  customer pays (the server's `cm_order_create` charges it); `compareAtPrice` is the original. Helpers in `shop/shop.ts`:
  `isSold` (stock reads as 0 everywhere), `onSale`, `salePercent`, `productTag` (promo label / −20% / Sold / badge).
  Cards: one tag, Sold = diagonal ribbon + faded photo + no quick add. Server refusal of Sold items: migration
  `20261221_cm_order_sold.sql` (**pending approval**; until then Sold is enforced in the browser only).
- `src/lib/colour.ts`: `colourFamily(hex)` (17 shopper families by HSL rules, tested) — the shop's Colour filter now
  filters by family (variant colours + `detectedColors`); `dominantColours(url)` k-means on the photo in the browser.
- CMS product editor: `ProductColorAssist` — Available / On sale / Sold buttons (On sale moves the price to "was" and
  starts at −20%), card-label preview, colours read automatically when a photo is uploaded (saved as colour tags),
  "Add as variant", "Set variant colours from their photos", and **Ask AI** → edge function `cm-ai-product`
  (Claude vision, shop admins only, only photos from the project's media bucket, suggestions only).
  **Pending:** deploy `cm-ai-product` + Jacq adds the ANTHROPIC_API_KEY secret.
- Audit fixtures: live.json has Polly the Parrot, the hoodie on sale (Christmas offer) and the crewneck Sold.

## Website walkthrough on a phone (PhoneMockup)

Rebuilt 27 Dec 2026: the phone shows **the website itself** (header, menu, pages, address bar), used on the homepage / About
app promo (`tone="dark"`) and the blog sidebar (`compact`). Five chapters: Find your way (home → menu → Classes), Learn (class →
verse lights up word by word → tick the activity), Play (quiz, mascot cheers, +10 XP), Join in (blog → React → type "pray" → 🙏),
Plan ahead (event → Add to calendar, a heart lands on the day → logo home). Real lessons, classes, posts, events, hero words
and service time from the CMS; Join in / Plan ahead are skipped when there is no post / upcoming event.
- `phone/useGuide.ts` — the hand: `go` (arc, eased by distance), `tap` (hover ring → press → ripple → act), `swipe` (drags the
  page, with momentum), `type`. A chapter is a script of these. Targets are `data-tap="…"`, measured live in unscaled units;
  wide targets are pressed towards the right so their words stay readable. CSS: `.pm-ui [data-near]` / `[data-down]`.
- Jacq, 18 Dec: **no buttons under the phone** (only chapter dots and a caption); a tap inside hands over to the visitor and the
  tour returns after 8 quiet seconds; `data-no-drift`; one design size (290px) scaled to fit. Demo only, nothing is saved or sent.
- **Pages are opaque sheets** (`Sheet`): pushed over / popped off like a phone browser, each with its own scroll; one chosen from the menu is
  placed under it and the menu lifts away. No cross-fades between pages, no stagger from invisible, no CSS transition and framer
  animation on the same element, no CSS filters on moving things (iPhone Safari flickers), captions in a fixed-height box.
  The tour stops only when the phone is fully out of view and rewinds its chapter there, unseen.
- Each press fires `pm:tap` on `.pm-ui` with the point, so a test can compare it with `elementFromPoint`.

## Emoji

- `src/lib/emoji.ts` — `firstEmoji` (whole graphemes; adds the missing colour marker so "❤" is stored as "❤️"), `searchEmoji`,
  `insertAt`. Data: `src/lib/emoji-data.json` (1,751, child-appropriate, church words added), made by `scripts/make-emoji.py`.
- `src/components/ui/EmojiPicker.tsx` — search by word or browse; `EmojiTool` = the "Add emoji" button for a text box (inserts at
  the cursor). Used in reactions, comments, Kids' wall and every long text field in the CMS.
- `EmojiField` = a one-line or multi-line box with the smiley built in; now on the contact message, checkout notes, mascot outfit,
  profile avatar and every plain text field in the CMS (addresses, links, colours, keys and dates stay plain). Typing digits
  finds number emoji; "phone" finds ☎️ 📱 📞. Phone numbers may carry an emoji: `telLink` / `waLink` keep only the digits.
- **Never cut text with `w[0]`, `charAt`, `split("")` or `slice(0, n)`** when a person wrote it (half an emoji shows as �):
  use `initialsOf`, `clip` or `graphemes` from `emoji.ts`.
- Windows (Chrome, Edge) has no flag emoji: `html[data-flags="font"]` (set by BOOT) uses `public/fonts/flags.woff2` (Twemoji,
  CC BY 4.0), downloaded only when a flag is on the page.
- **Live database updated 27 Dec 2026** with `supabase/migrations/20261227_cm_emoji_everywhere.sql` (Jacq approved): any single emoji
  is accepted, text is refused.

## Back to top and icons

- `src/components/site/BackToTop.tsx` (mounted in layout.tsx, not in /admin): appears after about a screen of scrolling, 48px,
  bottom-right above the home bar, a progress ring shows how far down you are, lifts above the shop's bag button
  (`[data-float-bag]`). `scrollToTop()` uses Lenis when it's running (`window.__lenis`, set by SmoothScroll), native smooth
  scroll otherwise, instant under reduced motion, then focuses `#main`. The footer button uses the same function.
- **One** Back to top only: the footer's own arrow was removed (18 Dec). The old fixed top reading-progress bar is gone too —
  iPhone Safari tinted the status-bar area from it, which showed as a black block behind the header (Jacq's screenshot);
  `themeColor` is now cream `#FBFAF7` so the browser bar always blends into the page.
- Footer (`SiteFooter.tsx`): visit banner → grid of brand (logo, tagline, service-time chip, socials) · Explore · Help &
  policies (incl. Cookie settings) · Contact, one `FooterHeading` style (small caps + accent bar), 44px rows; phones show
  Explore and Help side by side; bottom line © + Staff login; the wordmark stays.
- Reactions (`PostCard.tsx`): 16 quick reactions + "+" for the emoji search (see Emoji). A reaction that isn't saved is undone and the reason shown.
- Vercel toolbar turned off for previews and production (project setting `enablePreviewFeedback/enableProductionFeedback` =
  false, 18 Dec) and `vercel.live` removed from the CSP.
- Icons: Lucide only, drawn chunkier and rounder site-wide (`svg.lucide { stroke-width: 2.25 }` in globals.css). Emoji and text
  arrows used as UI icons were replaced (blog filters, shop arrows / shuffle / close / availability, "Open in Maps", order steps,
  daily challenges, cart, menus). Reactions and mascot emoji are content and stay.

## Smooth scrolling (Lenis)

`src/components/motion/SmoothScroll.tsx`, mounted in `src/app/layout.tsx`. Driven by `gsap.ticker`, with
`lenis.on("scroll", ScrollTrigger.update)`. On only for mouse/trackpad, full motion, outside `/admin`, and CMS → Site
settings → "Smooth scrolling" ≠ no (`fxSmooth`). Stops whenever something sets `body.style.overflow = "hidden"`
(menu, cart drawer, sheets, comments); nested scroll areas and `[data-lenis-prevent]`, dialogs scroll natively.

## Checking work

- **Main audit** `/home/claude/work/presby/audit.js` (W=320,390,768,1024,1440; RM=1 for reduced motion): serves `out/` with the
  live public content from `live.json` (a trimmed copy of `kh_public_collection` output, refreshed 18 Dec 2026), scrolls every
  page to the end, then reports content still hidden, elements sticking out sideways, broken images, tap targets under 40px
  (touch), unnamed controls, duplicate ids, h1 count and errors. The shop's hover "Quick add" panel is reported but intended.
- **CMS smoke test** `cms.js`: simulated owner session (auth + RPCs mocked, all writes blocked) opens all 33 CMS panels and the
  first item's editor in each collection at 1440 and 390. Red "Delete/Remove" buttons show up as "bad" — that's the button colour.
- Only Chromium is installed in the cloud sandbox: Firefox and Safari need checking on real devices.

- Screenshot script used for the hero round: serves `out/` locally, swaps blocked photo hosts for `/og.jpg`, pre-sets
  the cookie choice (`localStorage["cm-consent"]`) and records h1 count, overflow, 3D canvas and page errors per width.
  The cloud sandbox can't reach Supabase or Unsplash, so data-driven pages (class/lesson/collection/games) must be
  checked on the Vercel preview.
- QA sweep (`qa.js`, same approach): every route at 390 and 1440 for h1 count, sideways scroll, tap targets
  (≥40px tall on touch), unnamed controls, images without alt, duplicate ids, page errors. Also drive the phone menu,
  desktop mega menu and footer.
- Before pushing: `npx tsc --noEmit`, `npm run lint` (clean since 17 Dec — keep it clean), `npm run build`.
- `react-hooks/set-state-in-effect` is disabled line-by-line only where state must come from the URL, localStorage or
  a fetch after hydration (static export); each disable says why.

## Vercel projects

- `presby-redesign` (was `childrens-ministry-v3`) — this site (keep).
- `childrens-ministry-website` (`prj_LfBCUiykAYNybIjhVnTpY7eJBzHv`) — older copy, last deployed October 2026, no git link.
  Jacq asked for it to be removed (17 Dec 2026); deletion is irreversible, so Jacq does it in Vercel: project →
  Settings → General → Delete Project.
- **Supabase pauses free projects after ~7 days without traffic.** On 17 Dec 2026 `presby-kids-hub`
  (`mqmqgjynkocnvfwwhrof`) was found INACTIVE: classes, lessons, shop, games questions, CMS and sign-in all fail and
  pages fall back to seed or empty states (e.g. no class links, "Class not found"). Restore it from the Supabase
  dashboard (or with Jacq's approval via the MCP `restore_project`), then check classes, a lesson, the collection and
  `/admin` on the preview. Keep it awake with regular traffic or a paid plan.
- **Offline fallback** (`getPublic` in `src/lib/cms/client.ts`): if the database can't be reached, collections in
  `OFFLINE_OK` (classes, lessons — current only, units, questions, mascots, products, heroes, pages, blocks, public
  resources) show the built-in starter content. Teachers, events and posts never fall back (no placeholder people or
  invented dates in public). Checkout, sign-in, comments and the CMS still need the database.
- After a domain change, Supabase Auth (Dashboard → Authentication → URL configuration) must list the new address as
  Site URL / redirect URL, or sign-in and password-reset links point at the old one.

## Change log

| Date | Change |
|---|---|
| 2026-12-17 | **Hero redesign across every page.** Mobbin research (Maxima Therapy, Duolingo, Yellowbird, Headspace: big confident type on flat colour, wave dividers, line-art accents). New `heroTheme.ts` (per-page accent / motif / sticker); `PageHero` rebuilt on a shared `HeroFrame` (accent disc + dashed ring, dot grid, wave on every layout, breadcrumb always top-left, one title scale, accent eyebrow and squiggle, consistent heights `lg:min-h-[clamp(560px,74svh,700px)]`); ClassPage, LessonPage and the homepage hero moved onto the same frame. `HeroScene` gains `motif` and `accent`, skips Save-Data and missing WebGL. Lenis smooth scroll added (`SmoothScroll.tsx`, CMS switch `fxSmooth`). Verified 320/390/768/1024/1440: one h1, no sideways scroll, no page errors, 3D off under reduced motion, Lenis on for mouse, off for touch and reduced motion, pauses on scroll locks. CLAUDE.md created. |
| 2026-12-17 | **Completion & QA round.** Short address `presbykids.vercel.app` added to the project and set as `SITE_URL`. Feature inventory from every preview consolidated above. Heroes: outlined page word per page (heroTheme `word`), wave colour follows the next section (`--hero-next`), 3D shapes kept below the words on stacked (<1024px) layouts, collection hero shows before products load (h1 always present, error/loading below). Fixes: consent switches no longer re-mount on each render (moved out of render), consent close 44px; calendar Today/prev/next 44px; footer links 44px on touch; "Full calendar", "Show everything", "Try again" 44px; mega menu hides "0 classes" when the class list can't load. Lint now clean (12 errors → 0). QA sweep: 18 routes × 390/1440, no sideways scroll, no page errors, one h1. |
| 2026-12-17 | **Children's elements in the heroes** (Jacq: "use children elements… from premium UI patterns"). Mobbin: Duolingo ABC (kids over a hill, clouds), Superr (hand-drawn doodles), Figma Persona (chunky friendly shapes). New `HeroKids.tsx` wired into `HeroFrame` (every page except home, incl. class and lesson pages): kids peeking over the wave in the page palette, crayon doodles drawing in, paper clouds. Verified 320/390/768/1024/1440 screenshots; QA sweep 18 routes × 390/768/1440 = 54 checks, 0 issues; Lenis test unchanged. |
| 2026-12-17 | **Reference round (v2 Netlify site).** Researched presbyterian-childrens-ministry.netlify.app (structure, games, homepage, design). Games: Pip welcome, age groups, daily quiz (+20 XP), 3 rotating daily challenges with claimable XP, daily goal 20/40/60, new Arcade games Spell it and Story order, progress events; leaderboard shows nickname first word only; story completion counts only correct answers (bug fix). Offline fallback to starter content when the database is unreachable (Supabase project was paused). Heroes: no 3D on phones for short plain heroes (and no WebGL started), clouds moved clear of breadcrumbs and off phones, 3D shapes kept out of the breadcrumb band. Shop: `.tap` invisible 44px tap areas on swatches, toggles, quick-add sizes, "See availability", product titles; filter rows 44px. Verified: game flows at 1440/390 (Pip → setup → lesson → daily quiz → Spell it → Story order, no errors); QA sweep 54 checks clean; Lenis test unchanged. |
| 2026-12-17 | **3D worlds replace image heroes; page transitions.** New `worlds.ts` + `HeroWorld.tsx` (one interactive 3D concept per page — drag, tap, Spin button, scroll story; static sticker fallback) in every page hero and the homepage; `PageCurtain.tsx` colour-circle transitions between pages. "Join Our Service" removed everywhere (seed `ctaLabel` empty; live CMS settings `ctaLabel` cleared). Verified 320/390/768/1024/1440 screenshots; QA sweep 36 checks, only an inline "sign in" text link under 44px (exempt). |
| 2026-12-18 | **Website-wide refinement round.** New audit (`audit.js` with live content, all routes × 320/390/768/1024/1440 + reduced motion) and CMS smoke test (`cms.js`, 33 panels × 1440/390). Heroes: words + 3D side by side from 768px; class page and lesson page moved onto `HeroCrumbs` + `HeroWorldArt` (blocks / open Bible), 44px pills and print button; homepage chips no longer collide (compact Spin button, classes chip bottom-left), class count and age span come from the classes (no more "9 classes, ages 3 to 13"), service time no longer breaks badly. 3D on full motion only. Clothing: the lime ticker stripe is now brand blue (`bg-blueBrand-600`, white text) and stops when motion isn't full. Mascots: still under reduced motion (no bob/blink/think loop), speech bubble can't push past the screen, new players start with the mascot's own CMS colour (Lumi was showing green), scores send a valid colour. Phone mock-up: scales to fit (was cut off at 320px), shows the featured/newest real lesson (was hard-wired to Primary 2), lucide icons instead of emoji, brand blue games tab, tour pauses off-screen / on hover / focus and doesn't auto-advance under reduced motion, empty states; store buttons only with a link. Bugs: blog cards and home posts overflowing on phones (grid `minmax(0,1fr)`), newsletter form overflowing on tablets, games name field at 320px, calendar header at 320px, reactions/share/save/logo/team rows/"Send a message" and admin links now 44px, admin screens have an h1, hover-only "Quick add" can't catch taps on touch screens, gallery cross-fade keeps only 3 images in the page, empty reaction/comment totals can't crash. Copy: removed facts that contradicted the CMS ("since 2006", "nine classes", "ages 3 to 13"); team age hints come from Settings → groups. Results: 0 issues on every route at 390 and 1024; 320/768/1440 only the intended hover panel and the 33px day cells of the compact home calendar at 320 (meets WCAG 2.2 AA 24px); CMS 0 page errors; games/events/shop/Lenis tests pass. |
| 2026-12-18 | **Interactive refinement round.** Heroes: Spin buttons removed everywhere (one-off "Drag or tap me" cue instead); 3D worlds lean towards the mouse, drift apart / sink / wobble with scroll; hero words, clouds and doodles move with scroll on every page; homepage chips scatter on scroll and follow the mouse. Phone mock-up rebuilt as a working mini-app (Home lesson + verse audio + activity + prayer, Feed love + comments sheet, Games 3-question quiz with XP/streak/mascot, Events detail + add to calendar) with a guided finger tour, chapter replay buttons and visitor takeover; captions readable on dark and light backgrounds. Characters: 3D lamb rebuilt with eyes/pupils/shine, ears, muzzle, nostrils, smile, cheeks, tuft, tail and hooves, faces the visitor, blinks and nods, now larger; 3D dove gets eyes, beak and an olive branch and moved clear of the chips. Scroll life site-wide: photos drift in their frames and section headings glide in (MotionDirector, transform only). Homepage photo wall (carousel under the hero) removed (component deleted, CMS layout entry removed). Icons: Lucide everywhere with a chunkier rounded stroke; emoji/arrow glyph icons replaced; order tracker and daily "claimed" in brand blue instead of green. Back to top: new floating button on every page (progress ring, Lenis-aware, focus to #main, lifts above the bag button); footer button 44px and shares the logic. Verified: Back to top on 6 pages × desktop/tablet/phone/reduced motion (returns to 0, focus on main); full audit 27 routes × 320/390/768/1024/1440 + reduced motion (no new issues; reduced motion starts no 3D); CMS 33 panels 0 errors; games/events/shop/Lenis tests pass; phone tour runs all four journeys and hands over on tap. |
| 2026-12-18 | **Refinement, UI corrections & final optimisation.** Black screen traced from Jacq's iPhone screenshot to the fixed top reading-progress bar (gradient, no solid colour) that iPhone Safari used to tint the status-bar area → bar removed, theme colour cream. Duplicate Back to top (footer arrow) removed — one floating button site-wide. Phone mock-up: chapter buttons and Play/Pause removed, auto tour resumes 8 s after a tap, excluded from photo drift (was zooming/shifting phone images), empty lower halves filled with real lesson/event content, light ring on dark backgrounds. Reactions: 16 quick picks + "+" emoji field with device hints; server migration written (pending approval). Footer rebuilt (brand · Explore · Help & policies · Contact, consistent headings, 44px rows, responsive). Vercel toolbar disabled in project settings and CSP. CMS: retired progress-bar switch labelled. Verified: audit 27 routes × 320/390/768/1024/1440 + reduced motion (only the known 33px calendar cells at 320 and mid-fade photos); CMS 33 panels 0 errors; games/events/shop/Lenis/Back-to-top (24 checks) pass; reaction tests (quick pick, +, text refused, 👍🏽 accepted, server refusal rolls back) at 1440/390; phone tour runs all journeys; 0 fixed bars at the top edge. |
| 2026-12-18 | **Animation consistency, mock-up fixes, short address.** Desktop "missing animations" = Jacq's Windows "Animation effects" off (prefers-reduced-motion). New CMS option `reduceMotionMode: "full"` (seed default, live setting set to full): every device gets the same 3D worlds, tour, Lenis and scroll motion; all direct reduce checks go through `deviceWantsLessMotion()`, CSS uses `html[data-motion="reduced"]`. Phone mock-up: fixed design width (same screens everywhere), finger measured with the screen's real scale (was ~7% low → pointed under buttons), fingertip offset corrected, scrollable content pane with targets scrolled into view, newest copy of a target used, firmer spring, blog phone visible on phones/tablets. iPhone pale square on the dark app card: blur-filter blobs replaced by radial gradients (app card, featured band, footer, shop shadow) and `.safe-clip` on the card. Canonical address now `presbykids.vercel.app`. Verified: fingertip on target at every tap — home 1440/1024/768/390/320 (15/15 each), About 1440, blog 390, About 390 + blog 1024 with reduced motion (13/13, motion=full); audit 320/390/768/1024/1440 + reduced motion (only the known 33px calendar cells at 320 and the intended hover Quick add); lint/types/build clean. |
| 2026-12-18 | **Flicker and stability round.** Measured first (screen recordings with frame-diff blink detection + in-page instrumentation of layout shifts, opacity dips, DOM rebuilds, canvas churn and image swaps; `flick.js`/`flick.py`/`strip.py`, `inst.js`, `phflick.js` in work/presby). Causes found and fixed: (1) starter text, layout and service times replaced by live CMS content after load → build-time snapshot of public content (`scripts/snapshot.mjs` prebuild, `snapshot.ts`), identical live data no longer re-renders; (2) hero sticker swapped for a different 3D picture ~1–2 s in → sticker hidden when the boot script knows 3D will run, canvas fades in after its first frame, three prefetched, redraw on resize; (3) page curtain was a full-screen saturated colour on every click → cream circle with the accent heart, and the duplicate page fade under it removed (template fade only on reduced motion); (4) photo slideshows dipped both photos at once and ran off-screen → new photo fades in on top only once decoded, old stays beneath, paused off-screen/hidden tab; (5) phone mock-up went blank between screens (AnimatePresence wait) → popLayout overlap, and the tour pauses/resumes instead of restarting; (6) whole-page fallbacks (gallery, resources, class, lesson, custom page, order) let the footer jump into view → full-screen reserved space, and every spinner waits 0.5 s before showing; (7) collection showcase could swing in a blank card → next photo decoded first, no double fade; (8) CMS button style/corners applied after scripts → on `<html>` from the server; (9) frosted sticky bars (header, games, blog, resources, shop filters) → own layer + 12px blur (24px backdrop blur over the 3D canvas flickers on iOS/Android). Results: home load CLS 0.011→0.000–0.003, gallery 0.091→0.000; content swaps on first paint: none; 3D canvases rebuilt: 0 on every route; phone screen blank frames 0/550; tour fingertip on target 14/14 at 390 and 1440; audit 320/390/768/1024/1440 + reduced motion, games/shop/events/Lenis/Back-to-top and CMS tests pass. |
| 2026-12-18 | **CMS owner + clothing collection polish.** Jacq's account (josh.a.mens2016@gmail.com) added to `kh_private.admins` as owner (he set his own password; none passed through chat). The demo owner `admin.demo@example.com` is still active (Jacq didn't decide; disable it once he's in). Collection: product cards rebuilt to one layout — name (display font, uppercase like the showcase/detail/ticker — the old card name lost its uppercase to the button reset, two-line slot) → price (tabular figures) → one-line details → colour dots pinned to the bottom, so every row lines up (checked 320/390/768/1024/1440: all rows aligned, no sideways scroll). Category names shortened and made consistent (T-shirts, Hoodies, Long sleeves, Caps, Accessories, Souvenirs, Other items); live data: Shine Bright Cap → `cap`, Fishers of Men Tote → `accessory`. New CMS product fields **Photo framing — size (%)** (`photoZoom`, 80–150) and **position** (`photoAlign` top/center/bottom), used by cards, product view and showcase so garments fill their tiles evenly; set on the live data: cap 118, tote 112, La Presby tee 106. |
| 2026-12-18 | **Official name and address: Presby-Redesign.** Vercel project renamed `childrens-ministry-v3` → `presby-redesign` (same project id, Git link, settings and env vars; nothing redeployed or deleted). New domain `presby-redesign.vercel.app` added and verified, linked to branch `about-merge` (newest redesign build; production untouched). `SITE_URL` → https://presby-redesign.vercel.app (canonical, OG, JSON-LD, sitemap, robots); package name `presby-redesign`. Old addresses left attached to production for Jacq to redirect or remove. |
| 2026-12-19 | **Enhancements: content, community and interactive features.** Collection on phones: compact hero picture (`compactArt`), showcase arrows under the garment. Events: hosts/speakers as people with photos (`people` field, legacy "Name — role" still read), long "About this event" text, Media (flyers with lightbox, videos, PDF/document downloads) in the CMS and the event panel. Games: 6 new mascot rigs (bird, fish, bee, bunny, turtle, whale) in `Mascot.tsx` and live CMS (12 total, unlocks 0–800 XP); `MascotStudio.tsx` colour picker (swatches + any colour for body and tummy) and emoji outfit slots (head/face/neck/hand) filled from the device emoji keyboard (`firstEmoji`, hint in `src/lib/emoji.ts`), live preview, saved per device (`player.mascotAccent`, `player.outfit`). Bible Q&A: +500 questions (25 stories, 13 OT / 12 NT, 5 per level each, every one with a verse explanation; source in work/presby/qbank) in seed and live DB (1,142 total; checksum verified), 9 new seed units (orders 7–15); length bias of right answers cut (clearly-longest 53% → 23%). Watch & learn: new `videos` collection + CMS tab, `/games/videos/` (list, video, adaptive 5-question quiz locked per question, feedback, explanations, stars, XP into the game profile, per-device progress `cm_videos_v1`); video questions live in `questions` with `videoId` (drafts never public; excluded from the games); `VideoQuizEditor.tsx` drafts with AI via edge function `supabase/functions/cm-ai-questions` (admin + questions permission, key in Supabase secret ANTHROPIC_API_KEY, saves drafts only) and teacher publish/hide/edit. Community: Kids' wall tab on the blog (`CommunityWall.tsx`: nickname + class, device key `cm-post-token` (hash only on the server), all posts pre-moderated, WhatsApp-style edit (re-reviewed) and delete of own posts, likes, share), CMS "Kids' wall" moderation (`WallPanel.tsx`), own-comment edit/delete in `Comments.tsx`. Admin profiles: `ProfilePanel.tsx` (name + photo or emoji-on-colour avatar), `AdminAvatar.tsx` in the CMS header and sub-admin list. **Pending Jacq's approval (auto mode blocked):** migrations `20261219_cm_community_profiles.sql` (posts, own comment edit/delete, profile avatars) and `20261219_cm_videos.sql` (adds `videos` to `section_for`), edge function deploy `cm-ai-questions`, plus the ANTHROPIC_API_KEY secret (Jacq adds it). Until then the wall shows "opens soon", profile save says it's waiting, and videos can't be saved in the CMS. Parent accounts: no parent sign-in on this site yet (the database side is ready). Verified: audit 320/390/768/1024/1440 on /games, /games/videos (+ video page with test fixture), /blog — 0 issues; CMS videos/wall/account panels 0 errors; quiz flow screenshot-checked. |
| 2026-12-19 | **Comment panel fix, collection text alignment, 6 more mascots.** Blog comments on phones could not be closed: the bottom sheet was rendered inside the post card, and the card's touch press effect (`.card:active { transform: scale(.985) }`) made the card the frame for the fixed sheet, so pressing "Close" moved the sheet ~290px up and the tap/click landed elsewhere (measured: X at y 358 → 67 on press; no click fired). Fix: `CommentSheet` renders in a portal on `document.body`, stable close handler (ref), focus returns to the Comment button, 44px close; CSS guard `:is(.card,[data-card]):has([role=dialog], .fixed):active { transform: none }`; comment inputs 16px on phones (no iOS zoom). The blog sidebar phone mock-up no longer opens its own comments sheet during the auto tour (`compact`). Verified at 390: X tap, backdrop tap, mouse click and Escape all close; reopens only on Comment; nothing reappears in 15 s; 1440 inline panel toggles and stays closed. Collection: showcase garment, colour tags, name, price and arrows share one centre line on phones (tags become a centred row of 44px pills under the garment; strings and vertical labels from sm), balanced 2-line product name; toolbar on phones = full-width search ("Search the collection", 16px) then Filters · Sort · Shuffle; cards = category eyebrow → 2-line name → price → colours pinned to the bottom. Mascots: giraffe (ossicones, flicking ears, spots), kangaroo (tall ears, tail, pouch with a bobbing joey), monkey (heart face, round ears, curling tail), zebra (stripes, swaying mane), crocodile (snout with nostrils and little teeth, back ridge, swishing tail), crow (grey beak, tuft, tail, wings) in `Mascot.tsx`; seed + live CMS (18 mascots; unlocks 0/0/100/250/350/500 XP). Bear already existed (Bo the Bear, 300 XP), so it wasn't duplicated. Audit 320/390/768/1024/1440 on /blog, /games, /collection: no issues apart from the intended hover Quick add panel. |
| 2026-12-19 | **Mascot picker: Show all / Show less.** The setup screen's mascot grid (18 mascots) now starts collapsed — 2 rows on phones (8), 1 row from sm (6) — with a full-width 44px "Show all 18 mascots (n more)" / "Show less" toggle (`aria-expanded`, `aria-controls="mascot-grid"`), an "x of 18 unlocked" count beside the heading, newly shown tiles fade in, and collapsing scrolls the heading back into view if it was off-screen. A chosen mascot from further down moves into the last always-visible slot so it never disappears. Verified 390: 8 ↔ 18 tiles, grid 151 ↔ 390px; 1440: 6 ↔ 18, 95 ↔ 300px; lint/types/build clean. |
| 2026-12-21 | **3D mascots, interactive heroes, smart clothing.** Every mascot is now a live Three.js character animated with GSAP (new `three/mascot/`: procedural rig with elbows, fingers/paws/wings, feet, attached tails, blinking, moods, pointer-following; one shared renderer for all tiles). New mascot Polly the Parrot (seed + live CMS, 150 XP; 19 mascots). Big mascots can be picked up, dropped, spun and tapped; keyboard alternatives. Hero worlds: pieces can be picked up, moved and dropped (touch: sideways drag; vertical scrolls), drift home after 9 s; per-page CMS controls (3D on/off, grab, phones, size). Clothing: availability (Available / On sale / Sold), sale price + original, promo labels and auto −% labels, Sold ribbon (ordering closed), colour families for the filter, in-browser dominant-colour detection on upload, AI colour + category suggestions (edge function source). CMS: mascot live 3D preview with moods and 3D settings, site-wide 3D mascot settings, GLB model upload. Verified: 19 mascots rendered front/side (anatomy, tails attached, swimmers framed); games picker 19/19 live tiles at 390 and 1440, pick-up/drop; hero piece pick-up on About; shop labels (sale, −18%, Christmas offer, Sold); CMS mascots/products/heroes/settings 0 page errors; audit 320–1440 on 8 routes: only the known calendar cells at 320 and the intended hover Quick add; lint/types/build clean. **Pending approval:** migrations `20261221_cm_media_glb.sql`, `20261221_cm_order_sold.sql` (plus the earlier three), deploy `cm-ai-product` and `cm-ai-questions`, ANTHROPIC_API_KEY secret (Jacq). |
| 2026-12-27 | **Emoji fix, mascot redesign, website walkthrough.** Emoji: cause = live `cm_react` accepted 8 fixed emoji, so 8 of the 16 quick reactions and every searched one were refused; also plain "❤" didn't match, a 16-character limit cut emoji, one tap at a time was silently dropped, and a one-emoji comment was "too short". New keyword picker everywhere people write; migration `20261227_cm_emoji_everywhere.sql` (**pending Jacq's approval**), tested on local Postgres with 1,771 cases. Mascots: all 19 re-sculpted with textures, painted animated faces, follow-through on ears and tails, a habit each; stills for loading / no 3D; heroes use the same characters. Phone: rebuilt as a guided walkthrough of the website. Also: the games' welcome uses the lamb's CMS name (was "Pip", then "Lumi"), CMS lists no longer run off phone screens. Verified: emoji 33/33 × 3 runs at 390/820/1440 incl. all 1,506 picker buttons and CMS editor → blog; walkthrough 20/20 presses on target at 320/390/768/1024/1440; 10 pages × 5 widths clean; no-3D fallback; lint/types/build clean. Chromium only. |
| 2026-12-27 | **Emoji everywhere, second round.** Emoji button added to the remaining text fields (contact, checkout notes, mascot outfit, profile, all plain CMS fields); number and phone searches; initials, shortened text, the typed hero word, menu shuffle, calendar badges and footer wordmark no longer cut an emoji in half; flags drawn on Windows. Migration refined: phone numbers written in number emoji are flagged for moderators, taken-back reactions no longer use up the 24 kinds per post. **Still pending Jacq's approval: applying `20261227_cm_emoji_everywhere.sql` to the live database.** Verified: emoji 33/33, fields and content 45/45 (11 kinds incl. joined, skin tone, flag, number emoji) at 390/820/1440, CMS editor → blog at 390/1440, 10 pages × 5 widths clean, 1,773 validation cases on local Postgres; lint/types/build clean. Chromium only. |
| 2026-12-27 | **12 Children's Service mascots.** Each animal cut out of Jacq's sheet on its own, CAHN marks and green kit removed, La Bethel crest and blue kit on; a matching 3D model of each (fur, face, outfit) rendered as front/side/back, happy/excited/thinking/surprised and walking/running/dancing/jumping/sitting/waving: 12 × 14 transparent pictures plus avatars. New `/mascots/` page, picker in the games setup, avatars in the CMS profile, `PresbyMascot` / `PresbyAvatar` components. Checked: 168 pictures (transparent, whole, one animal, one size), identity 144/144 against each front view, choosing / saving / playing 32/32 at 320–1440, 11 pages × 5 widths clean, lint / types / build clean. Chromium only. |
| 2026-12-27 | **Live: emoji update and the twelve mascots; mascots across the site.** Jacq approved: `cm_emoji_everywhere` applied to the live database (checked: 13 emoji kinds accepted, text refused) and PR #2 merged into `about-merge` (live at presby-redesign.vercel.app). Then the twelve placed site-wide (list under "The 12 Children's Service mascots"), new not-found page, games bar no longer runs off phones with a big score. Checked: places 46/46 at 320/390/768/1024/1440, picker and games 32/32, 11 pages × 5 widths clean, lint / types / build clean. Chromium only. |
| 2026-12-27 | **Heroes and phone story fixed at the root.** Heroes: the picture was hidden until the 3D had loaded, so slow, failed or dropped 3D left an empty disc → the world's own picture is now there from the first paint; new pages could open scrolled past the hero → they start at the top; checkout, order tracking and the "not found" pages had no hero → `SmallHero`; mascots and videos pages had borrowed pictures → own worlds; stars seen edge-on, blank photo backs, cropped dove, half-buried cross, sun over the classes label, headings pushed onto what follows → fixed. Phone story: see-through pages on top of each other, blank menu, page chosen under a moving menu, 4px jump when a caption wrapped, scroll position carried over, restarts at the edge of the screen → rebuilt as opaque sheets. Checked: 29 routes × 5 widths (hero, picture, one h1), 3D slow / failing / lost / missing, 30 link-to-link openings, story 7 runs × 75 s frame by frame (all presses on target, phone never moves, screen always covered), scroll away and back, visitor taking over, 11 pages × 5 widths. Chromium only. **Waiting:** reference pictures from Jacq for the nine friends not yet in the Children's Service style (dove, owl, fox, turtle, bunny, bird, monkey, zebra, parrot). |
| 2026-12-28 | **Bible questions: repeats removed.** All 1,142 live questions read one by one. 77 asked a fact another question already asked (21 of them in The Rich Young Man and The Woman Caught in Sin) → replaced with new questions on other parts of each story, each with its verse. 24 reworded (21 needed the story title to make sense, 3 were confusing). Two older one-question Pentecost entries that repeated the Pentecost story set to draft, not deleted. Levels unchanged (10 or 5 per level per story). Live collection version 4 → 5; seed the same. |
