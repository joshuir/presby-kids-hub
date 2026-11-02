"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, FileText, Lock, Search } from "lucide-react";
import { adminList, restrictedResources, vaultLink } from "@/lib/cms/client";
import { loadArchive } from "@/lib/lessonArchive";
import { fmtDate } from "@/lib/format";
import { resourceKind, safeLink } from "@/lib/resources";
import type { LessonDoc, ResourceDoc } from "@/lib/cms/types";
import { cn } from "@/lib/cn";
import { PageHeader, Panel, useNotify } from "./ui";

const field = "h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20";

/** Teachers & admins: every previous lesson by class, and the teacher-only resources. */
export function TeacherArea() {
  const notify = useNotify();
  const [lessons, setLessons] = useState<LessonDoc[] | null>(null);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [res, setRes] = useState<ResourceDoc[] | null>(null);
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");

  useEffect(() => {
    let live = true;
    loadArchive()
      .then((v) => {
        if (!live) return;
        if (Array.isArray(v)) setLessons(v);
        else {
          notify("Previous lessons are for teachers and admins.", "err");
          setLessons([]);
        }
      })
      .catch((e) => {
        if (!live) return;
        notify((e as Error).message, "err");
        setLessons([]);
      });
    adminList("classes").then((c) => live && setClasses(c.map((x) => ({ id: x.id, name: x.name })))).catch(() => {});
    restrictedResources().then((r) => live && setRes(r ?? []));
    return () => {
      live = false;
    };
  }, [notify]);

  const name = (id: string) => classes.find((c) => c.id === id)?.name ?? id;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (lessons ?? []).filter((l) => (!cls || l.classId === cls) && (!t || `${l.title} ${l.bibleRef} ${l.topic} ${l.memoryRef}`.toLowerCase().includes(t)));
  }, [lessons, q, cls]);

  return (
    <div className="grid gap-5" data-testid="teacher-area">
      <PageHeader title="Teacher area" intro="Every lesson your classes have taught, plus resources shared with teachers. Families only see each class's current lesson." />
      <Panel title={`Lesson archive${lessons ? ` (${lessons.length})` : ""}`} intro="Open any lesson to see the full plan, objectives, hymns, flyer and video.">
        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, passage or topic" aria-label="Search lessons" className={cn(field, "pl-9")} />
          </div>
          <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class" className={field}>
            <option value="">All classes</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {lessons === null ? <p className="text-sm text-slate-500">Loading…</p> : null}
        {lessons && !shown.length ? <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No lessons found.</p> : null}
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200" data-testid="archive-list">
          {shown.slice(0, 200).map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 bg-white px-3 py-2.5">
              <span className="w-24 shrink-0 text-xs font-semibold text-slate-500">{fmtDate(l.lessonDate, { day: "numeric", month: "short", year: "numeric" })}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{l.title}</span>
                <span className="block truncate text-xs text-slate-500">{name(l.classId)} · {l.bibleRef}</span>
              </span>
              <a href={`/classes/lesson/?c=${encodeURIComponent(l.classId)}&l=${encodeURIComponent(l.slug)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
                Open <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Teacher resources" intro="Files shared only with teachers (and admins). Links open for a few minutes at a time.">
        {res === null ? <p className="text-sm text-slate-500">Loading…</p> : null}
        {res && !res.length ? <p className="text-sm text-slate-500">Nothing shared with teachers yet.</p> : null}
        <ul className="grid gap-2 sm:grid-cols-2">
          {(res ?? []).map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const link = r.file ? await vaultLink(r.file) : safeLink(r.url);
                    if (link) window.open(link, "_blank", "noopener");
                  } catch (e) {
                    notify((e as Error).message, "err");
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-400"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600"><FileText className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{r.title}</span>
                  <span className="text-xs text-slate-500">{r.category} · {resourceKind(r).label}</span>
                </span>
                {r.visibility === "admins" ? <Lock className="h-4 w-4 text-slate-400" aria-label="Admins only" /> : null}
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
