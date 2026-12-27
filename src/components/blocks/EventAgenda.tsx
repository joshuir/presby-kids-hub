"use client";

import { CrewNote } from "@/components/mascots/CrewNote";
import { initialsOf } from "@/lib/emoji";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, CalendarDays, Check, ChevronRight, Clock, FileDown, FileText, Film, Image as ImageIcon, Link2, MapPin, Mic2, Share2, Ticket, Users, X } from "lucide-react";
import type { EventDoc } from "@/lib/cms/types";
import { eventPhase, fmtTime, splitPerson, todayISO, type EventPhase, type PersonEntry } from "@/lib/format";
import { VideoEmbed } from "@/components/ui/VideoEmbed";
import { sized } from "@/lib/img";
import { cn } from "@/lib/cn";
import { AddToCalendar } from "./EventCard";

/*
 * Events agenda + detail panel. Research (Mobbin): Luma (agenda grouped by day, detail panel that
 * slides in with a registration block), Meetup / Circle (host row, date & venue cards, sticky
 * action bar), Sketch / Sana (Upcoming / Past tabs). Phases come from the dates (eventPhase).
 */

const PHASE: Record<EventPhase, { label: string; cls: string }> = {
  ongoing: { label: "Happening now", cls: "bg-coral text-white" },
  upcoming: { label: "Upcoming", cls: "bg-sky-soft text-blueBrand-700" },
  completed: { label: "Finished", cls: "bg-ink/10 text-ink/60" },
};

export function PhasePill({ phase, className }: { phase: EventPhase; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold", PHASE[phase].cls, className)}>
      {phase === "ongoing" ? <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-white" /> : null}
      {PHASE[phase].label}
    </span>
  );
}

/** The event's flyer in a circle with its colour ring. */
export function Flyer({ e, size, className }: { e: EventDoc; size: number; className?: string }) {
  const pic = e.image || e.logo;
  const ring = e.color || "#2563EB";
  return (
    <span className={cn("relative block shrink-0", className)} style={{ width: size, height: size }}>
      <span aria-hidden className="absolute -inset-1 rounded-full" style={{ background: `conic-gradient(${ring}, #FFC53D, ${ring})` }} />
      <span className="absolute inset-0 overflow-hidden rounded-full border-4 border-white bg-paper">
        {pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sized(pic, size * 2, size * 2)} alt="" loading="lazy" width={size} height={size} className={cn("h-full w-full", !e.image && e.logo ? "object-contain p-3" : "object-cover")} />
        ) : (
          <span className="grid h-full w-full place-items-center font-display font-extrabold" style={{ background: `${ring}22`, color: ring, fontSize: size / 3 }}>{initialsOf(e.title, 1)}</span>
        )}
      </span>
    </span>
  );
}

const longDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
function dayLabel(iso: string) {
  const t = todayISO();
  const tm = new Date(Date.parse(t + "T12:00:00") + 864e5).toISOString().slice(0, 10);
  if (iso === t) return "Today";
  if (iso === tm) return "Tomorrow";
  return longDate(iso);
}
const when = (e: EventDoc) =>
  e.endDate && e.endDate > e.date
    ? `${new Date(e.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${new Date(e.endDate + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
    : `${fmtTime(e.startTime)}${e.endTime ? ` – ${fmtTime(e.endTime)}` : ""}`;

/** round face: the uploaded photo, or initials */
function Face({ p, size = "h-10 w-10 text-sm", ring = "" }: { p: PersonEntry; size?: string; ring?: string }) {
  const { name, photo } = splitPerson(p);
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-blueBrand-600 font-extrabold text-white", size, ring)}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sized(photo, 160, 160)} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}

function Avatars({ people }: { people: PersonEntry[] }) {
  if (!people.length) return null;
  return (
    <span className="flex items-center">
      {people.slice(0, 4).map((p, i) => (
        <Face key={i} p={p} size="h-7 w-7 text-[11px]" ring="-ml-1.5 border-2 border-white first:ml-0 bg-blueBrand-100 !text-blueBrand-700" />
      ))}
      <span className="ml-2 text-xs font-bold text-ink/55">{people.length === 1 ? splitPerson(people[0]).name : `${splitPerson(people[0]).name} +${people.length - 1}`}</span>
    </span>
  );
}

/** Upcoming / Past tabs and the agenda grouped by day. Opens the detail panel (deep link ?event=id). */
export function EventAgenda({ events }: { events: EventDoc[] }) {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [open, setOpen] = useState<EventDoc | null>(null);
  const now = Date.now();
  const { upcoming, past } = useMemo(() => {
    const withPhase = events.map((e) => ({ e, p: eventPhase(e, now) }));
    return {
      // happening now first, then soonest
      upcoming: withPhase.filter((x) => x.p !== "completed").sort((a, b) => (a.p === b.p ? a.e.date.localeCompare(b.e.date) || a.e.startTime.localeCompare(b.e.startTime) : a.p === "ongoing" ? -1 : 1)),
      past: withPhase.filter((x) => x.p === "completed").sort((a, b) => b.e.date.localeCompare(a.e.date)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);
  // deep link: /events/?event=<id>
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("event");
    const hit = id ? events.find((e) => e.id === id) : null;
    if (hit) setOpen(hit);
  }, [events]);
  const show = (e: EventDoc | null) => {
    setOpen(e);
    const u = new URL(location.href);
    if (e) u.searchParams.set("event", e.id);
    else u.searchParams.delete("event");
    history.replaceState(null, "", u);
  };
  const list = tab === "upcoming" ? upcoming : past;
  const groups = list.reduce<{ key: string; label: string; items: typeof list }[]>((acc, x) => {
    const key = x.p === "ongoing" ? "now" : x.e.date;
    const label = x.p === "ongoing" ? "Happening now" : dayLabel(x.e.date);
    const g = acc.find((a) => a.key === key);
    if (g) g.items.push(x);
    else acc.push({ key, label, items: [x] });
    return acc;
  }, []);

  return (
    <div data-testid="event-agenda">
      <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-ink/10" role="tablist" aria-label="Which events">
        {(
          [
            ["upcoming", `Upcoming (${upcoming.length})`],
            ["past", `Past (${past.length})`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("min-h-11 rounded-full px-5 text-sm font-extrabold transition", tab === k ? "bg-ink text-white" : "text-ink/60 hover:text-ink")}>
            {l}
          </button>
        ))}
      </div>

      {!list.length ? <CrewNote id="crow" pose="sitting" className="card mt-6 p-5 text-lg text-ink/65">{tab === "upcoming" ? "No events coming up yet — check back soon." : "No past events yet."}</CrewNote> : null}

      <ol className="mt-6 grid gap-8">
        {groups.map((g) => (
          <li key={g.key} className="relative pl-6">
            <span aria-hidden className={cn("absolute left-0 top-2 h-3 w-3 rounded-full ring-4", g.key === "now" ? "bg-coral ring-coral/20" : "bg-blueBrand-600 ring-blueBrand-100")} />
            <span aria-hidden className="absolute bottom-0 left-[5px] top-6 w-0.5 bg-ink/10" />
            <h3 className="font-display text-xl font-extrabold">{g.label}</h3>
            <ul className="mt-3 grid gap-3 lg:grid-cols-2">
              {g.items.map(({ e, p }) => (
                <li key={e.id}>
                  <button type="button" onClick={() => show(e)} data-event={e.id} className={cn("card group flex w-full items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-card", p === "completed" && "opacity-80")}>
                    <Flyer e={e} size={84} className="transition duration-500 group-hover:rotate-6" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <PhasePill phase={p} />
                        {e.category ? <span className="text-xs font-bold text-ink/50">{e.category}</span> : null}
                      </span>
                      <span className="mt-1 block font-display text-lg font-extrabold leading-tight">{e.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-ink/60">
                        <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden />{tab === "past" ? new Date(e.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : when(e)}</span>
                        {e.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{e.location}</span> : null}
                      </span>
                      {e.hosts?.length || e.speakers?.length ? <span className="mt-2 block"><Avatars people={[...(e.hosts ?? []), ...(e.speakers ?? [])]} /></span> : null}
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {open ? <EventDetail e={open} onClose={() => show(null)} /> : null}
    </div>
  );
}

/** Slide-in panel (desktop) / full sheet (phone) with everything about one event. */
export function EventDetail({ e, onClose }: { e: EventDoc; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const phase = eventPhase(e);
  const flyers = (e.flyers ?? []).filter(Boolean);
  const videos = (e.videos ?? []).map((v) => v.trim()).filter(Boolean);
  const docs = (e.documents ?? []).filter((d) => d?.url);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const last = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", key);
      last?.focus?.();
    };
  }, [onClose]);
  const share = async () => {
    const url = `${location.origin}/events/?event=${e.id}`;
    try {
      const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
      if (typeof nav.share === "function") await nav.share({ title: e.title, text: e.description, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* dismissed */
    }
  };
  const people = (title: string, list: PersonEntry[] | undefined, Icon: typeof Users) =>
    list?.length ? (
      <section>
        <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-ink/50"><Icon className="h-4 w-4" aria-hidden /> {title}</h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {list.map((l, i) => {
            const { name, role } = splitPerson(l);
            return (
              <li key={i} className="flex items-center gap-3 rounded-2xl bg-paper p-3">
                <Face p={l} size="h-12 w-12 text-sm" />
                <span className="min-w-0"><span className="block font-bold leading-tight">{name}</span>{role ? <span className="block text-sm text-ink/55">{role}</span> : null}</span>
              </li>
            );
          })}
        </ul>
      </section>
    ) : null;

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="event-title">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" />
      <div data-lenis-prevent className="ev-panel absolute inset-x-0 bottom-0 top-[6dvh] flex flex-col overflow-hidden rounded-t-[2rem] bg-cream shadow-2xl sm:inset-y-3 sm:left-auto sm:right-3 sm:top-3 sm:w-[min(560px,calc(100vw-24px))] sm:rounded-[2rem]">
        <div className="flex items-center justify-between gap-2 border-b border-ink/10 px-4 py-2">
          <button ref={close} type="button" onClick={onClose} aria-label="Close event details" className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/5"><X className="h-5 w-5" aria-hidden /></button>
          <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold hover:bg-ink/5">
            {copied ? <><Check className="h-4 w-4" aria-hidden /> Link copied</> : typeof (navigator as Navigator & { share?: unknown }).share === "function" ? <><Share2 className="h-4 w-4" aria-hidden /> Share</> : <><Link2 className="h-4 w-4" aria-hidden /> Copy link</>}
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-28 pt-6 sm:px-7">
          <div className="grid place-items-center">
            <Flyer e={e} size={200} />
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-center">
            <PhasePill phase={phase} />
            {e.category ? <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-ink/60 ring-1 ring-ink/10">{e.category}</span> : null}
          </div>
          <h2 id="event-title" className="mt-3 text-balance text-center font-display text-3xl font-extrabold leading-tight sm:text-4xl">{e.title}</h2>
          <div className="mt-6 grid gap-2">
            <div className="flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-ink/5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-soft text-blueBrand-700"><CalendarDays className="h-5 w-5" aria-hidden /></span>
              <span>
                <span className="block font-bold">{longDate(e.date)}{e.endDate && e.endDate > e.date ? ` – ${longDate(e.endDate)}` : ""}</span>
                <span className="block text-sm text-ink/60">{fmtTime(e.startTime)}{e.endTime ? ` – ${fmtTime(e.endTime)}` : ""} · Accra time</span>
              </span>
            </div>
            {e.location ? (
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location + ", Accra")}`} target="_blank" rel="noreferrer" className="flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-ink/5 hover:ring-blueBrand-300">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sun-soft text-[#9A6400]"><MapPin className="h-5 w-5" aria-hidden /></span>
                <span><span className="block font-bold">{e.location}</span><span className="inline-flex items-center gap-1 text-sm text-blueBrand-700">Open in Maps <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></span></span>
              </a>
            ) : null}
          </div>
          {e.description ? <p className="mt-6 text-lg leading-8 text-ink/80">{e.description}</p> : null}
          <div className="mt-8 grid gap-8">
            {e.details ? (
              <section>
                <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-ink/50"><BookOpen className="h-4 w-4" aria-hidden /> About this event</h3>
                <div className="mt-3 whitespace-pre-line text-base leading-7 text-ink/80">{e.details}</div>
              </section>
            ) : null}
            {people("Hosted by", e.hosts, Users)}
            {people("Speakers & guests", e.speakers, Mic2)}
            {e.activities?.length ? (
              <section>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink/50">Programme</h3>
                <ol className="mt-3 grid gap-0">
                  {e.activities.map((a, i) => {
                    const { name, role } = splitPerson(a);
                    const timed = /^\d{1,2}[:.]\d{2}/.test(name);
                    return (
                      <li key={i} className="relative flex gap-4 pb-4 pl-6 last:pb-0">
                        <span aria-hidden className="absolute left-0 top-1.5 h-3 w-3 rounded-full border-2 border-blueBrand-600 bg-white" />
                        {i < e.activities!.length - 1 ? <span aria-hidden className="absolute bottom-0 left-[5px] top-5 w-0.5 bg-blueBrand-100" /> : null}
                        {timed ? <span className="w-14 shrink-0 font-extrabold tabular-nums text-blueBrand-700">{name}</span> : null}
                        <span className="font-semibold">{timed ? role : a}</span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}
            {flyers.length ? (
              <section>
                <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-ink/50"><ImageIcon className="h-4 w-4" aria-hidden /> Flyers</h3>
                <ul className={cn("mt-3 grid gap-3", flyers.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                  {flyers.map((f, i) => (
                    <li key={f + i}>
                      <button type="button" onClick={() => setZoom(f)} className="group block w-full overflow-hidden rounded-2xl bg-white ring-1 ring-ink/10" aria-label={`Open flyer ${i + 1} full size`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={sized(f, 800, 1000)} alt={`${e.title} flyer ${i + 1}`} loading="lazy" className="aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {videos.length ? (
              <section>
                <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-ink/50"><Film className="h-4 w-4" aria-hidden /> Videos</h3>
                <div className="mt-3 grid gap-3">
                  {videos.map((v, i) => <VideoEmbed key={v + i} url={v} title={`${e.title} video ${i + 1}`} />)}
                </div>
              </section>
            ) : null}
            {docs.length ? (
              <section>
                <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-ink/50"><FileDown className="h-4 w-4" aria-hidden /> Downloads</h3>
                <ul className="mt-3 grid gap-2">
                  {docs.map((d, i) => (
                    <li key={d.url + i}>
                      <a href={d.url} target="_blank" rel="noreferrer" download className="flex min-h-14 items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-ink/10 hover:ring-blueBrand-300">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#FFE8E1] text-[#B43C1F]"><FileText className="h-5 w-5" aria-hidden /></span>
                        <span className="min-w-0 flex-1"><span className="block truncate font-bold">{d.label || "Download"}</span><span className="block text-xs uppercase tracking-wide text-ink/50">{(d.url.split("?")[0].split(".").pop() || "file").slice(0, 5)}</span></span>
                        <FileDown className="h-5 w-5 text-blueBrand-700" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {e.registerInfo || e.registerUrl ? (
              <section className="rounded-2xl bg-white p-5 ring-1 ring-ink/5">
                <h3 className="flex items-center gap-2 font-display text-xl font-extrabold"><Ticket className="h-5 w-5 text-coral" aria-hidden /> Registration</h3>
                {e.registerInfo ? <p className="mt-2 whitespace-pre-line leading-7 text-ink/75">{e.registerInfo}</p> : null}
              </section>
            ) : null}
          </div>
        </div>
        {zoom ? (
          <div className="absolute inset-0 z-20 grid place-items-center bg-ink/85 p-4" role="dialog" aria-label="Flyer" onClick={() => setZoom(null)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoom} alt={`${e.title} flyer`} className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl" />
            <span className="absolute right-3 top-3 flex gap-2">
              <a href={zoom} download target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-ink"><FileDown className="h-4 w-4" aria-hidden /> Save</a>
              <button type="button" onClick={() => setZoom(null)} aria-label="Close flyer" className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink"><X className="h-5 w-5" aria-hidden /></button>
            </span>
          </div>
        ) : null}
        {/* sticky action bar (Meetup) */}
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 bg-white/95 px-5 py-3 backdrop-blur">
          <span className="text-sm font-bold text-ink/60">{phase === "completed" ? "This event has finished" : when(e)}</span>
          <span className="flex flex-wrap gap-2">
            {phase !== "completed" ? <AddToCalendar e={e} up /> : null}
            {e.registerUrl && phase !== "completed" ? <a href={e.registerUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-sun px-5 text-sm font-extrabold text-ink">Register</a> : null}
          </span>
        </div>
      </div>
    </div>
  );
}
