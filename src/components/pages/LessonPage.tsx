"use client";

import { VerseChallenge } from "@/components/games/VerseChallenge";
import { Buddy } from "@/components/games/Mascot";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { SplitWords } from "@/components/motion/SplitWords";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpenText, Download, FileText, HandHeart, Image as ImageIcon, Lock, Music, Music2, Play, Printer, Sparkles, Target } from "lucide-react";
import { HeroCrumbs, HeroFrame, HeroWorldArt } from "@/components/site/PageHero";
import { Container } from "@/components/site/Container";
import { Loading } from "@/components/site/LoadState";
import { VideoEmbed } from "@/components/ui/VideoEmbed";
import { downloadUrl } from "@/lib/cms/client";
import { classLessons, fmtDate } from "@/lib/format";
import { useContent } from "@/lib/useContent";
import { useAdminLessons } from "./useAdminPreview";
import { useLessonArchive } from "@/lib/lessonArchive";
import { RichText } from "@/components/ui/RichText";
import type { LessonDoc, ResourceItem } from "@/lib/cms/types";

const RES_ICON: Record<ResourceItem["kind"], typeof FileText> = { notes: FileText, worksheet: FileText, activity: Sparkles, audio: Music, image: ImageIcon, other: Download };

const VersePlayer = dynamic(() => import("@/components/remotion/VersePlayer"), { ssr: false, loading: () => <div className="grid aspect-square w-full place-items-center rounded-3xl bg-sky-soft text-sm font-bold text-blueBrand-700">Loading the video…</div> });

/** Animated memory-verse video (Remotion), loaded only when someone presses play. */
function VerseVideo({ verse, reference, title }: { verse: string; reference: string; title: string }) {
  const [on, setOn] = useState(false);
  return (
    <section className="no-print mt-6" data-lesson="verse-video">
      {on ? (
        <div className="mx-auto max-w-md"><VersePlayer verse={verse} reference={reference} title={title} /></div>
      ) : (
        <button type="button" onClick={() => { setOn(true); track("verse_video_play", { lesson: title }); }} className="group flex w-full items-center gap-4 rounded-[1.6rem] border border-ink/10 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-card" data-testid="verse-video-play">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-coral text-white transition group-hover:scale-105"><Play className="h-6 w-6 translate-x-0.5" fill="currentColor" aria-hidden /></span>
          <span>
            <span className="block font-display text-xl font-bold">Watch the memory verse</span>
            <span className="block text-sm text-ink/60">A short animated video to learn it by heart</span>
          </span>
        </button>
      )}
    </section>
  );
}

export function LessonPage() {
  const sp = useSearchParams();
  const cid = sp.get("c") ?? "";
  const slug = sp.get("l") ?? "";
  const preview = sp.get("preview");
  const classes = useContent("classes");
  const pub = useContent("lessons");
  const drafts = useAdminLessons(!!preview);
  const archive = useLessonArchive();
  const arch = Array.isArray(archive) ? archive : null;
  if (!classes || !pub) return <Loading label="Loading lesson…" />;
  const c = classes.find((x) => x.id === cid);
  const match = (x: LessonDoc) => x.classId === cid && (x.slug === slug || x.id === preview);
  const l = (drafts ?? pub).find(match) ?? arch?.find(match);
  if (c && !l && (archive === "loading")) return <Loading label="Loading lesson…" />;
  if (c && !l && (archive === "out" || archive === "denied")) {
    return (
      <div data-testid="lesson-locked"><Container className="max-w-xl py-24 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-sky-soft text-blueBrand-700"><Lock className="h-7 w-7" aria-hidden /></span>
        <h1 className="mt-5 font-display text-4xl font-extrabold">This is a previous lesson</h1>
        <p className="mt-3 text-lg text-ink/65">Earlier lessons are kept for teachers and ministry leaders. Families can always find this week&apos;s lesson on the class page.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/classes/view/?c=${c.id}`} className="btn btn-primary">This week&apos;s lesson</Link>
          {archive === "out" ? <a href={`/admin/?next=${encodeURIComponent(`/classes/lesson/?c=${cid}&l=${slug}`)}`} className="btn btn-ghost">Teacher sign in</a> : null}
        </div>
        {archive === "denied" ? <p className="mt-4 text-sm text-ink/55">Your account doesn&apos;t have teacher access — ask the main admin.</p> : null}
      </Container></div>
    );
  }
  if (!c || !l) {
    return (
      <Container className="py-24 text-center">
        <h1 className="font-display text-4xl font-extrabold">Lesson not found</h1>
        <Link href={c ? `/classes/view/?c=${c.id}` : "/classes/"} className="btn btn-primary mt-6">Back to the class</Link>
      </Container>
    );
  }
  const { list } = classLessons(arch ?? pub, c.id);
  const idx = list.findIndex((x) => x.id === l.id);
  const newer = idx > 0 ? list[idx - 1] : null;
  const older = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  const href = (s: string) => `/classes/lesson/?c=${c.id}&l=${s}`;

  return (
    <article>
      {l.status !== "published" && l.status !== "archived" ? (
        <div className="no-print bg-sun px-4 py-2 text-center text-sm font-bold">Preview — this lesson is {l.status} and not visible to families yet.</div>
      ) : null}
      <HeroFrame page="lesson" tag="header" style="lesson" layout="side" shapes={false}>
        <Container className="relative pb-14 pt-5 sm:pb-36 sm:pt-7 md:pb-24">
          <HeroCrumbs crumbs={[{ href: "/classes/", label: "Classes" }, { href: `/classes/view/?c=${c.id}`, label: c.name }, { href: "", label: l.title }]} />
          <div className="mt-4 grid items-center gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:gap-8">
            <div data-hero-copy className="min-w-0">
              <p data-ph style={{ "--i": 1 } as React.CSSProperties} className="text-sm font-extrabold uppercase tracking-[0.14em] text-[var(--hx-ink)]">{c.name} · {fmtDate(l.lessonDate)}</p>
              <h1 className="hero-title-sm mt-3 font-display font-extrabold text-balance"><SplitWords hero text={l.title} mark="none" /></h1>
              <div data-ph style={{ "--i": 2 } as React.CSSProperties} className="mt-5 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-sm font-bold text-white">{l.bibleRef}</span>
                {l.topic ? <span className="inline-flex min-h-11 items-center rounded-full bg-sun-soft px-4 text-sm font-bold text-[#9A6400]">{l.topic}</span> : null}
                <button type="button" onClick={() => window.print()} className="no-print inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold shadow-soft ring-1 ring-ink/10 transition hover:-translate-y-0.5 active:translate-y-0">
                  <Printer className="h-4 w-4" aria-hidden /> Printable sheet
                </button>
              </div>
            </div>
            <HeroWorldArt page="lesson" className="no-print mx-auto hidden aspect-square w-full max-w-[420px] md:block" />
          </div>
        </Container>
      </HeroFrame>

      <Container className="max-w-4xl">
        {l.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.bannerUrl} alt="" className="mb-6 aspect-[16/6] w-full rounded-[1.6rem] object-cover" />
        ) : null}
        {l.mainThrust ? (
          <section className="mb-6 flex items-start gap-4 rounded-[2rem] bg-sun p-6 sm:p-8" data-lesson="thrust">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/70"><Target className="h-6 w-6" aria-hidden /></span>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-ink/60">Main thrust</h2>
              <p className="mt-1 font-display text-2xl font-extrabold leading-snug sm:text-3xl">{l.mainThrust}</p>
            </div>
          </section>
        ) : null}
        <figure className="rounded-[2rem] bg-blueBrand-600 p-6 text-white sm:p-8">
          <figcaption className="text-xs font-extrabold uppercase tracking-wider text-white/70">Memory verse</figcaption>
          <blockquote className="mt-2 font-display text-3xl font-extrabold leading-tight sm:text-4xl">“{l.memoryVerse}”</blockquote>
          <p className="mt-2 font-bold text-white/75">{l.memoryRef}</p>
        </figure>

        {l.memoryVerse ? <VerseVideo verse={l.memoryVerse} reference={l.memoryRef} title={l.title} /> : null}
        {l.memoryVerse ? <VerseChallenge verse={l.memoryVerse} reference={l.memoryRef} /> : null}

        {l.introVideoUrl ? <div className="no-print mt-8"><VideoEmbed url={l.introVideoUrl} title={`${l.title} — intro`} /></div> : null}

        {l.storyVideoUrl ? (
          <section className="no-print mt-10" data-lesson="video">
            <h2 className="font-display text-3xl font-extrabold">Watch the Bible story</h2>
            <div className="mt-4 overflow-hidden rounded-[1.6rem]">
              {/youtu|vimeo/.test(l.storyVideoUrl) ? <VideoEmbed url={l.storyVideoUrl} title={`${l.title} — Bible story`} /> : <video src={l.storyVideoUrl} controls preload="metadata" className="aspect-video w-full bg-black" />}
            </div>
          </section>
        ) : null}

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <section className="card p-6" data-lesson="objectives">
            <h2 className="font-display text-2xl font-bold">Learning objectives</h2>
            {l.objectives?.filter(Boolean).length ? (
              <ul className="mt-3 grid gap-2">
                {l.objectives.filter(Boolean).map((o, i) => (
                  <li key={i} className="flex items-start gap-2.5 leading-7 text-ink/75"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blueBrand-500" />{o}</li>
                ))}
              </ul>
            ) : <p className="mt-2 leading-7 text-ink/70">{l.objective}</p>}
            {l.objectives?.filter(Boolean).length && l.objective ? <p className="mt-3 text-sm text-ink/55">{l.objective}</p> : null}
          </section>
          <section className="card p-6">
            <h2 className="font-display text-2xl font-bold">Topic</h2>
            <p className="mt-2 font-semibold">{l.topic}</p>
            <p className="mt-1 text-sm text-ink/55">{l.bibleRef} · taught {fmtDate(l.lessonDate)}</p>
          </section>
        </div>

        <section className="mt-10">
          <h2 className="font-display text-3xl font-extrabold">The Bible story</h2>
          <div className="mt-4 grid gap-4 text-lg leading-8 text-ink/80">
            {l.story.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <p className="mt-4 font-bold text-blueBrand-700">Read it together: {l.bibleRef}</p>
        </section>

        {l.content ? (
          <section className="mt-10 rounded-[2rem] border border-ink/10 bg-white p-6 sm:p-8" data-lesson="content">
            <h2 className="flex items-center gap-2 font-display text-3xl font-extrabold"><BookOpenText className="h-7 w-7 text-blueBrand-600" aria-hidden /> The full lesson</h2>
            <RichText text={l.content} className="prose-kids mt-4 text-lg leading-8" />
          </section>
        ) : null}

        {l.hymns?.filter(Boolean).length ? (
          <section className="mt-10" data-lesson="hymns">
            <h2 className="font-display text-3xl font-extrabold">Hymns &amp; songs</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {l.hymns.filter(Boolean).map((h, i) => {
                const [title, num, link] = h.split("|").map((x) => x.trim());
                const href = link && /^https:\/\//i.test(link) ? link : "";
                const body = (
                  <>
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#FFE8E1] text-coral"><Music2 className="h-5 w-5" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{title}</span>
                      {num ? <span className="text-sm text-ink/55">{num}</span> : null}
                    </span>
                  </>
                );
                return (
                  <li key={i}>
                    {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 p-4 transition hover:-translate-y-0.5">{body}</a> : <div className="card flex items-center gap-3 p-4">{body}</div>}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {l.storyMedia?.length ? (
          <section className="no-print mt-10">
            <h2 className="font-display text-2xl font-bold">Story pictures &amp; videos</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {l.storyMedia.map((m, i) => (
                <figure key={i} className="card overflow-hidden">
                  {m.type === "video" ? (
                    /youtu|vimeo/.test(m.url) ? <VideoEmbed url={m.url} title={m.caption || l.title} /> : <video src={m.url} controls preload="metadata" className="aspect-video w-full bg-black" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt={m.caption || ""} loading="lazy" className="aspect-video w-full object-cover" />
                  )}
                  {m.caption ? <figcaption className="p-3 text-sm text-ink/60">{m.caption}</figcaption> : null}
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {l.discussion?.length ? (
          <section className="mt-10">
            <h2 className="font-display text-3xl font-extrabold">Discussion questions</h2>
            <ol className="mt-4 grid gap-3">
              {l.discussion.map((q, i) => (
                <li key={i} className="card flex items-start gap-4 p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sun font-display font-extrabold">{i + 1}</span>
                  <span className="pt-1 text-lg font-semibold">{q}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {l.activitySteps?.length ? (
          <section className="mt-10 rounded-[2rem] bg-[#DCFCE7] p-6 sm:p-8">
            <h2 className="font-display text-3xl font-extrabold">Activity: {l.activityTitle}</h2>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {l.activitySteps.map((st, i) => (
                <li key={i} className="rounded-2xl bg-white p-4">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#15803D]">Step {i + 1}</div>
                  <p className="mt-1 font-semibold leading-6">{st}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {l.prayer ? (
          <section className="mt-10 card p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-3xl font-extrabold"><HandHeart className="h-7 w-7 text-coral" aria-hidden /> Prayer</h2>
            <p className="mt-3 text-lg italic leading-8 text-ink/75">{l.prayer}</p>
          </section>
        ) : null}

        {l.flyerUrl ? (
          <section className="no-print mt-10" data-lesson="flyer">
            <h2 className="font-display text-2xl font-bold">Lesson flyer</h2>
            {/\.pdf($|\?)/i.test(l.flyerUrl) ? (
              <a href={downloadUrl(l.flyerUrl)} target="_blank" rel="noopener noreferrer" className="card mt-4 flex max-w-md items-center gap-3 p-4">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-soft text-blueBrand-700"><FileText className="h-5 w-5" aria-hidden /></span>
                <span className="flex-1 font-bold">Download the flyer (PDF)</span>
                <Download className="h-5 w-5 text-ink/40" aria-hidden />
              </a>
            ) : (
              <a href={l.flyerUrl} target="_blank" rel="noopener noreferrer" className="mt-4 block max-w-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.flyerUrl} alt={`${l.title} flyer`} loading="lazy" className="w-full rounded-2xl shadow-card" />
              </a>
            )}
          </section>
        ) : null}

        <section id="resources" className="no-print mt-10 scroll-mt-28">
          <h2 className="font-display text-3xl font-extrabold">Downloadable resources</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {(l.resources ?? []).map((r, i) => {
              const Icon = RES_ICON[r.kind] ?? Download;
              const isPrint = r.url === "#print";
              const inner = (
                <>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-soft text-blueBrand-700"><Icon className="h-5 w-5" aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{r.label}</span>
                    <span className="text-xs font-semibold uppercase text-ink/50">{isPrint ? "print / save as PDF" : r.kind}</span>
                  </span>
                  <Download className="h-5 w-5 text-ink/40" aria-hidden />
                </>
              );
              return (
                <li key={i}>
                  {isPrint ? (
                    <button type="button" onClick={() => window.print()} className="card flex w-full items-center gap-3 p-4 text-left">{inner}</button>
                  ) : (
                    <a href={downloadUrl(r.url)} className="card flex items-center gap-3 p-4" target="_blank" rel="noreferrer">{inner}</a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <nav aria-label="More lessons" className="no-print mt-12 grid gap-3 sm:grid-cols-2">
          {older ? (
            <Link href={href(older.slug)} className="card flex items-center gap-3 p-4">
              <ArrowLeft className="h-5 w-5" aria-hidden />
              <span><span className="block text-xs font-bold uppercase text-ink/50">Previous lesson</span><span className="font-bold">{older.title}</span></span>
            </Link>
          ) : !arch ? (
            <a href={`/admin/?next=${encodeURIComponent(`/classes/view/?c=${c.id}`)}`} className="card flex items-center gap-3 p-4 text-ink/70">
              <Lock className="h-5 w-5" aria-hidden />
              <span><span className="block text-xs font-bold uppercase text-ink/50">Previous lessons</span><span className="font-bold">For teachers — sign in</span></span>
            </a>
          ) : <span />}
          {newer ? (
            <Link href={href(newer.slug)} className="card flex items-center justify-end gap-3 p-4 text-right">
              <span><span className="block text-xs font-bold uppercase text-ink/50">Next lesson</span><span className="font-bold">{newer.title}</span></span>
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Link>
          ) : null}
        </nav>
        <div className="no-print mt-6 rounded-[1.6rem] bg-[#58CC02] p-5 text-white sm:flex sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Buddy kind="lion" color="#F59E0B" mood="wave" size={64} look={false} />
            <div>
            <div className="font-display text-xl font-extrabold">Practise with the Bible games</div>
            <div className="text-white/85">Earn XP on stories like this one.</div>
            </div>
          </div>
          <Link href="/games/" className="btn mt-3 bg-white text-[#46A302] sm:mt-0">Play now</Link>
        </div>
      </Container>
    </article>
  );
}
