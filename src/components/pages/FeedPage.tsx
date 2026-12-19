"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Camera, Clapperboard, Megaphone, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Container } from "@/components/site/Container";
import { PageHero } from "@/components/site/PageHero";
import { PageLayout } from "@/components/site/PageLayout";
import { PostCard } from "@/components/blocks/PostCard";
import { Loading } from "@/components/site/LoadState";
import { Socials } from "@/components/blocks/Socials";
import { PhoneMockup } from "@/components/blocks/PhoneMockup";
import { useContent } from "@/lib/useContent";
import { sized } from "@/lib/img";
import { initials } from "@/lib/site";
import { Dropdown } from "@/components/ui/Dropdown";
import { CommunityWall } from "@/components/blocks/CommunityWall";
import { cn } from "@/lib/cn";

const FILTERS = [
  ["all", "All", <Sparkles key="i" className="h-4 w-4 text-[#C98A00]" />],
  ["verse", "Verses", <BookOpen key="i" className="h-4 w-4 text-blueBrand-600" />],
  ["photo", "Photos", <Camera key="i" className="h-4 w-4 text-coral" />],
  ["video", "Videos", <Clapperboard key="i" className="h-4 w-4 text-blueBrand-600" />],
  ["news", "News & events", <Megaphone key="i" className="h-4 w-4 text-coral" />],
] as const;

export function FeedPage() {
  const posts = useContent("posts");
  const teachersRaw = useContent("teachers");
  const teachers = useMemo(() => teachersRaw ?? [], [teachersRaw]);
  const events = useContent("events") ?? [];
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("all");
  const [who, setWho] = useState<string | null>(null);
  const [tab, setTab] = useState<"teachers" | "wall">("teachers");
  // a shared Kids' wall post (#c-12) opens the wall
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known after hydration
    if (/^#c-\d+$/.test(location.hash)) setTab("wall");
  }, []);
  const authors = useMemo(() => teachers.filter((t) => (posts ?? []).some((p) => p.authorId === t.id)), [teachers, posts]);
  const list = useMemo(
    () =>
      [...(posts ?? [])]
        .filter((p) => (f === "all" || p.kind === f || (f === "news" && p.kind === "event")) && (!who || p.authorId === who))
        .sort((a, b) => (b.pinned === "yes" ? 1 : 0) - (a.pinned === "yes" ? 1 : 0) || b.date.localeCompare(a.date)),
    [posts, f, who],
  );
  // jump to a shared post (#id) once posts have loaded
  useEffect(() => {
    if (!posts?.length || !location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }, [posts]);

  const sections: Record<string, React.ReactNode> = {
    hero: <PageHero page="blog" eyebrow="From our classrooms" title="Stories, verses & *news*" intro="Weekly verses, photos from class and news for families — straight from our teachers." />,
    feed: (
      <Container className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div id="feed" className="min-w-0 scroll-mt-28">
          <div role="group" aria-label="Which posts" className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-paper p-1">
            {([["teachers", "Teachers' posts"], ["wall", "Kids' wall"]] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("min-h-11 rounded-full text-sm font-extrabold transition", tab === k ? "bg-white shadow-sm" : "text-ink/60 hover:text-ink")}>{l}</button>
            ))}
          </div>
          {tab === "wall" ? <CommunityWall /> : (
          <>
          {/* sticky controls — compact on phones */}
          <div className="sticky top-[76px] z-20 -mx-4 bg-cream/90 px-4 pb-3 pt-2 glass-bar sm:mx-0 sm:rounded-2xl sm:px-0">
            <div className="grid grid-cols-2 gap-2">
              <Dropdown
                label="Post type"
                hideLabel
                testId="post-type"
                value={f}
                onChange={(v) => setF(v as (typeof FILTERS)[number][0])}
                options={FILTERS.map(([k, l, icon]) => ({
                  value: k,
                  label: k === "all" ? "All posts" : l,
                  icon,
                  count: (posts ?? []).filter((p) => (k === "all" || p.kind === k || (k === "news" && p.kind === "event")) && (!who || p.authorId === who)).length,
                }))}
              />
              <Dropdown
                label="Teacher"
                hideLabel
                testId="post-teacher"
                align="right"
                value={who ?? ""}
                onChange={(v) => setWho(v || null)}
                options={[
                  { value: "", label: "All teachers", icon: <Users className="h-4 w-4 text-blueBrand-600" />, count: (posts ?? []).length },
                  ...authors.map((t) => ({
                    value: t.id,
                    label: t.name,
                    hint: t.role || undefined,
                    count: (posts ?? []).filter((p) => p.authorId === t.id).length,
                    icon: t.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sized(t.photo, 60, 60)} alt="" className="h-6 w-6 rounded-full object-cover" />
                    ) : (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-sky-soft text-[10px] font-extrabold">{initials(t.name)}</span>
                    ),
                  })),
                ]}
              />
            </div>
          </div>
          {!posts ? <Loading label="Loading the feed…" /> : null}
          <div className="-mx-4 mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 sm:mx-0 sm:gap-4">
            {list.map((p, i) => (
              <div key={p.id} data-reveal className="[&_.card]:rounded-none sm:[&_.card]:rounded-[1.75rem]">
                <PostCard post={p} author={teachers.find((t) => t.id === p.authorId)} event={events.find((e) => e.id === p.eventId)} index={i} />
              </div>
            ))}
            {posts && !list.length ? <p className="card p-6 text-ink/60">No posts here yet.</p> : null}
          </div>
          </>
          )}
        </div>
        <aside className="grid gap-4 lg:sticky lg:top-28">
          <div className="rounded-[1.6rem] bg-[#DCFCE7] p-5">
            <ShieldCheck className="h-7 w-7 text-[#15803D]" aria-hidden />
            <div className="mt-2 font-display text-lg font-bold">A safe space for families.</div>
            <p className="mt-1 text-sm leading-6 text-ink/70">Teachers post the news. Children&apos;s and families&apos; posts and every comment are read by a teacher before they appear.</p>
          </div>
          <div className="mx-auto w-full max-w-[290px] lg:max-w-none">
            <PhoneMockup compact />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold">Follow along</h2>
            <p className="mb-3 text-sm text-ink/55">The latest from our social channels.</p>
            <div className="[&_ul]:!grid-cols-1"><Socials /></div>
          </div>
        </aside>
      </Container>
    ),
  };
  return (
    <div>
      <PageLayout page="blog" sections={sections} />
    </div>
  );
}
