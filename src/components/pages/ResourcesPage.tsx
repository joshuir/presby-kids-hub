"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, ExternalLink, FileText, Film, Image as ImageIcon, Link2, Lock, Music, Presentation, Search, Sheet, X } from "lucide-react";
import { Container } from "@/components/site/Container";
import { PageHero } from "@/components/site/PageHero";
import { Loading } from "@/components/site/LoadState";
import { Dropdown } from "@/components/ui/Dropdown";
import { restrictedResources, supa, vaultLink } from "@/lib/cms/client";
import { DEFAULT_RESOURCE_CATEGORIES, fmtSize, resourceKind, safeLink } from "@/lib/resources";
import { useContent } from "@/lib/useContent";
import { useSettings } from "@/lib/site";
import { track } from "@/lib/analytics";
import { sized } from "@/lib/img";
import { cn } from "@/lib/cn";
import type { ResourceDoc } from "@/lib/cms/types";

const KIND_ICON = { pdf: FileText, doc: FileText, slides: Presentation, sheet: Sheet, image: ImageIcon, video: Film, audio: Music, link: Link2, file: FileText } as const;
const KIND_TONE: Record<string, string> = {
  pdf: "bg-[#FFE8E1] text-[#C2410C]", doc: "bg-sky-soft text-blueBrand-700", slides: "bg-sun-soft text-[#9A6400]", sheet: "bg-[#DCFCE7] text-[#15803D]",
  image: "bg-[#F3E8FF] text-[#7E22CE]", video: "bg-[#FFE4E6] text-[#BE123C]", audio: "bg-[#E0F2FE] text-[#0369A1]", link: "bg-paper text-ink/70", file: "bg-paper text-ink/70",
};
const KIND_LABEL: Record<string, string> = { "": "All types", pdf: "PDFs", doc: "Documents", slides: "Slides", sheet: "Spreadsheets", image: "Images", video: "Videos", audio: "Audio", link: "Links" };

/** Resource Vault: search, filter by category and type, and open/download. Teacher-only items appear when signed in. */
export function ResourcesPage() {
  const s = useSettings();
  const sp = useSearchParams();
  const pub = useContent("resources");
  const [extra, setExtra] = useState<ResourceDoc[] | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [cat, setCat] = useState(sp.get("cat") ?? "");
  const [kind, setKind] = useState("");
  const [sort, setSort] = useState("featured");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    supa().auth.getSession().then(({ data }) => live && setSignedIn(!!data.session));
    restrictedResources().then((r) => live && setExtra(r));
    return () => {
      live = false;
    };
  }, []);

  const all = useMemo(() => {
    const seen = new Set<string>();
    return [...(pub ?? []), ...(extra ?? [])].filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  }, [pub, extra]);
  const cats = useMemo(() => {
    const base = s.resourceCategories?.length ? s.resourceCategories : DEFAULT_RESOURCE_CATEGORIES;
    const used = new Set(all.map((r) => r.category).filter(Boolean));
    return [...base.filter((c) => used.has(c)), ...[...used].filter((c) => !base.includes(c))];
  }, [all, s.resourceCategories]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = all.filter(
      (r) =>
        (!cat || r.category === cat) &&
        (!kind || resourceKind(r).key === kind) &&
        (!t || `${r.title} ${r.description} ${r.category} ${(r.tags ?? []).join(" ")} ${r.fileName ?? ""}`.toLowerCase().includes(t)),
    );
    return out.sort((a, b) =>
      sort === "newest" ? (b.date || "").localeCompare(a.date || "") : sort === "az" ? a.title.localeCompare(b.title) :
      (b.featured === "yes" ? 1 : 0) - (a.featured === "yes" ? 1 : 0) || Number(a.order ?? 99) - Number(b.order ?? 99) || (b.date || "").localeCompare(a.date || ""),
    );
  }, [all, q, cat, kind, sort]);

  const open = async (r: ResourceDoc, download: boolean) => {
    setErr("");
    try {
      setBusy(r.id);
      const link = r.file ? await vaultLink(r.file, download ? r.fileName || r.title : undefined) : safeLink(r.url);
      if (!link) throw new Error("This resource doesn't have a link yet.");
      track(download ? "file_download" : "resource_open", { resource_title: r.title, resource_category: r.category, file_type: resourceKind(r).label });
      if (download) window.location.assign(link);
      else window.open(link, "_blank", "noopener");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const kinds = Object.keys(KIND_LABEL).filter((k) => !k || all.some((r) => resourceKind(r).key === k));

  return (
    <div>
      <PageHero page="resources" eyebrow="Resource vault" title="Everything in *one place*." intro={s.resourcesTitle || "Programmes, hymnals, lesson materials, flyers and videos from the children's ministry — search, filter and download."} />
      <Container className="mt-4 pb-20">
        <div className="sticky top-[76px] z-20 -mx-2 rounded-2xl bg-cream/90 px-2 py-3 backdrop-blur">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
            <label className="relative block">
              <span className="sr-only">Search resources</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/40" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search hymnals, programmes, lessons…" className="h-12 w-full rounded-full border border-ink/10 bg-white pl-12 pr-10 text-base outline-none focus:border-blueBrand-500 focus:ring-4 focus:ring-blueBrand-500/15" data-testid="res-search" />
              {q ? <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-ink/50 hover:bg-ink/5"><X className="h-4 w-4" /></button> : null}
            </label>
            <Dropdown label="Category" hideLabel value={cat} onChange={setCat} testId="res-category" options={[{ value: "", label: "All categories" }, ...cats.map((c) => ({ value: c, label: c, count: all.filter((r) => r.category === c).length }))]} />
            <Dropdown label="Type" hideLabel value={kind} onChange={setKind} testId="res-type" options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
            <Dropdown label="Sort" hideLabel value={sort} onChange={setSort} align="right" options={[{ value: "featured", label: "Featured first" }, { value: "newest", label: "Newest" }, { value: "az", label: "A–Z" }]} />
          </div>
        </div>

        {err ? <p role="alert" className="mt-4 rounded-2xl bg-[#FFE8E1] p-4 font-semibold text-[#9A3412]">{err}</p> : null}

        {pub === null ? <Loading label="Loading resources…" /> : (
          <>
            <p className="mt-4 text-sm font-semibold text-ink/55" aria-live="polite">{list.length} {list.length === 1 ? "resource" : "resources"}{extra?.length ? ` · including ${extra.length} for teachers` : ""}</p>
            {list.length ? (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="res-list">
                {list.map((r) => {
                  const k = resourceKind(r);
                  const Icon = KIND_ICON[k.key];
                  const restricted = r.visibility && r.visibility !== "public";
                  return (
                    <li key={r.id} className="flex flex-col overflow-hidden rounded-[1.6rem] border border-ink/10 bg-white transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,.5)]" data-resource={r.id}>
                      {r.thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={sized(r.thumb, 640, 360)} alt="" loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" />
                      ) : (
                        <div className={cn("grid aspect-[16/9] place-items-center", KIND_TONE[k.key])}><Icon className="h-12 w-12" aria-hidden /></div>
                      )}
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                          <span className="text-blueBrand-700">{r.category}</span>
                          <span className="text-ink/40">· {k.label}{r.fileSize ? ` · ${fmtSize(r.fileSize)}` : ""}</span>
                          {restricted ? <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[10px] text-white"><Lock className="h-3 w-3" aria-hidden />{r.visibility === "admins" ? "Admins" : "Teachers"}</span> : null}
                        </div>
                        <h2 className="mt-2 font-display text-xl font-bold leading-snug">{r.title}</h2>
                        {r.description ? <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-ink/65">{r.description}</p> : null}
                        <div className="mt-auto flex flex-wrap gap-2 pt-4">
                          {r.file ? (
                            <>
                              <button type="button" disabled={busy === r.id} onClick={() => open(r, true)} className="btn btn-primary !px-4 !py-2 text-sm" data-download={r.id}><Download className="h-4 w-4" aria-hidden /> Download</button>
                              {["pdf", "image", "video", "audio"].includes(k.key) ? <button type="button" disabled={busy === r.id} onClick={() => open(r, false)} className="btn btn-ghost !px-4 !py-2 text-sm">View</button> : null}
                            </>
                          ) : safeLink(r.url) ? (
                            <button type="button" onClick={() => open(r, false)} className="btn btn-primary !px-4 !py-2 text-sm">{k.key === "video" ? "Watch" : "Open"} <ExternalLink className="h-4 w-4" aria-hidden /></button>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-6 rounded-[1.6rem] border border-dashed border-ink/20 p-10 text-center">
                <p className="font-display text-2xl font-bold">{all.length ? "Nothing matches that search." : "Resources are on their way."}</p>
                <p className="mt-2 text-ink/60">{all.length ? "Try another word or clear the filters." : "Programmes, hymnals and lesson materials will appear here soon."}</p>
              </div>
            )}
            {!signedIn ? (
              <p className="mt-10 flex flex-wrap items-center gap-2 text-sm text-ink/60">
                <Lock className="h-4 w-4" aria-hidden /> Teachers: <a href="/admin/?next=%2Fgallery%2Fresources%2F" className="tap font-bold text-blueBrand-700 underline decoration-2 underline-offset-2">sign in</a> to see resources shared with teachers.
              </p>
            ) : null}
          </>
        )}
      </Container>
    </div>
  );
}
