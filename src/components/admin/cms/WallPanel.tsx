"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, RotateCcw, X } from "lucide-react";
import { adminCommunityPosts, adminSetCommunityPost, notReady } from "@/lib/cms/client";
import { cn } from "@/lib/cn";

type Item = Awaited<ReturnType<typeof adminCommunityPosts>>[number];
const FILTERS = ["pending", "approved", "rejected", "deleted", "all"] as const;
const LABEL: Record<string, string> = { pending: "Waiting", approved: "On the wall", rejected: "Not shared", deleted: "Deleted by the writer", all: "All" };

/** Kids' wall moderation: nothing a child or family writes appears until a teacher approves it; edits come back here. */
export function WallPanel({ notify }: { notify: (msg: string, kind?: "ok" | "err") => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [off, setOff] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  const load = useCallback(() => {
    adminCommunityPosts()
      .then((d) => setItems(d ?? []))
      .catch((e) => {
        setItems([]);
        if (notReady(e)) setOff(true);
        else notifyRef.current(String((e as Error).message ?? e), "err");
      });
  }, []);
  useEffect(() => load(), [load]);

  const shown = useMemo(() => (items ?? []).filter((c) => filter === "all" || c.status === filter), [items, filter]);
  const count = (f: string) => (f === "all" ? items?.length ?? 0 : (items ?? []).filter((x) => x.status === f).length);

  const act = async (p: Item, st: "approved" | "rejected" | "pending") => {
    setBusy(p.id);
    try {
      await adminSetCommunityPost(p.id, st, notes[p.id] ?? p.note ?? "");
      notify(st === "approved" ? "Approved — it's on the Kids' wall" : st === "rejected" ? "Not shared (the writer sees your note)" : "Moved back to waiting");
      load();
    } catch (e) {
      notify((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  };

  if (off) {
    return <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-900">The Kids&apos; wall isn&apos;t switched on in the database yet (waiting for the database update to be approved).</p>;
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("min-h-11 rounded-full px-4 text-sm font-bold", filter === f ? "bg-slate-900 text-white" : "bg-slate-100 hover:bg-slate-200")}>
            {LABEL[f]} <span className="tabular-nums opacity-70">{count(f)}</span>
          </button>
        ))}
      </div>
      {items === null ? <p className="mt-6 text-sm text-slate-500">Loading…</p> : null}
      <ul className="mt-5 grid gap-3">
        {shown.map((p) => (
          <li key={p.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <b>{p.name}</b>
              <span className="text-slate-500">{[p.kind === "parent" ? "Parent" : "Child", p.className, new Date(p.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })].filter(Boolean).join(" · ")}</span>
              {p.editedAt ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold">edited</span> : null}
              {p.flagged ? <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900"><AlertTriangle size={12} aria-hidden="true" /> {p.flagReason || "Check carefully"}</span> : null}
              <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold">{LABEL[p.status] ?? p.status}</span>
            </div>
            <p className="mt-2 whitespace-pre-line">{p.body}</p>
            {p.moderatedBy ? <p className="mt-1 text-xs text-slate-500">Last checked by {p.moderatedBy}</p> : null}
            {p.status !== "deleted" ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={notes[p.id] ?? p.note ?? ""}
                  onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
                  placeholder="Note for the writer if not shared (optional, kind)"
                  aria-label="Note for the writer"
                  maxLength={200}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                />
                {p.status !== "approved" ? <button type="button" disabled={busy === p.id} onClick={() => act(p, "approved")} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-blue-600 px-4 text-sm font-bold text-white"><Check size={16} aria-hidden="true" /> Approve</button> : null}
                {p.status !== "rejected" ? <button type="button" disabled={busy === p.id} onClick={() => act(p, "rejected")} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-slate-100 px-4 text-sm font-bold"><X size={16} aria-hidden="true" /> Don&apos;t share</button> : null}
                {p.status !== "pending" ? <button type="button" disabled={busy === p.id} onClick={() => act(p, "pending")} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-slate-100 px-4 text-sm font-bold"><RotateCcw size={16} aria-hidden="true" /> Back to waiting</button> : null}
              </div>
            ) : null}
          </li>
        ))}
        {items && !shown.length ? <li className="text-sm text-slate-500">Nothing here.</li> : null}
      </ul>
    </div>
  );
}
