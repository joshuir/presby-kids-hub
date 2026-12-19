"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, EyeOff, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { adminList, adminMutate, adminPatchMany, adminUpsert, adminUpsertMany, draftVideoQuestions, type DraftQuestion } from "@/lib/cms/client";
import type { QuestionDoc } from "@/lib/cms/types";
import { cn } from "@/lib/cn";

type Doc = Record<string, unknown>;
const LEVELS = ["easy", "medium", "hard", "expert"] as const;
const input = "h-11 w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 text-sm outline-none focus:border-blueBrand-500 focus:ring-2 focus:ring-blueBrand-500/20";

/**
 * The questions for one Watch & learn video. They live in the Game questions collection with this video's id,
 * so the same publishing rules apply: drafts (AI suggestions or unfinished questions) never reach the website;
 * a teacher reads each one, fixes it if needed and publishes it.
 */
export function VideoQuizEditor({ video }: { video: Doc }) {
  const vid = String(video.id ?? "");
  const [items, setItems] = useState<QuestionDoc[] | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [count, setCount] = useState(8);
  const [editing, setEditing] = useState<QuestionDoc | null>(null);

  const load = useCallback(async () => {
    if (!vid) return;
    try {
      const all = await adminList("questions");
      setItems(all.filter((q) => q.videoId === vid));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [vid]);
  useEffect(() => void load(), [load]);

  if (!vid) {
    return <p className="rounded-2xl bg-sky-soft p-4 text-sm font-semibold">Save the video first, then come back here to add its questions.</p>;
  }

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setErr("");
    setNote("");
    try {
      await fn();
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const base = () => ({
    videoId: vid,
    story: String(video.story || video.title || "Video"),
    ref: String(video.ref || ""),
    testament: (video.testament as "OT" | "NT") || "NT",
  });

  const draft = () =>
    run("draft", async () => {
      const text = String(video.summary ?? "").trim();
      if (text.length < 80) throw new Error("Add the video's summary or transcript above first (a few sentences at least), then save.");
      const qs: DraftQuestion[] = await draftVideoQuestions({
        title: String(video.title ?? ""),
        ref: String(video.ref ?? ""),
        text,
        count,
        ageGroup: String(video.ageGroup ?? "all"),
        existing: (items ?? []).map((q) => q.question),
      });
      await adminUpsertMany(
        "questions",
        qs.map((q) => ({ ...base(), question: q.question, options: q.options, answer: q.answer, explain: q.explain, difficulty: q.difficulty, source: "ai", status: "draft" })),
      );
      setNote(`${qs.length} questions drafted. They're hidden until you check and publish each one.`);
    });

  const publish = (ids: string[], status: "published" | "draft") =>
    run("pub", () => adminPatchMany("questions", Object.fromEntries(ids.map((id) => [id, { status }]))));

  const remove = (id: string) =>
    run("del", async () => {
      // deletes are always confirmed
      if (!window.confirm("Remove this question? This can't be undone.")) return;
      await adminMutate("questions", (docs) => docs.filter((d) => d.id !== id));
    });

  const save = (q: QuestionDoc) =>
    run("save", async () => {
      const opts = q.options.map((o) => o.trim());
      if (!q.question.trim()) throw new Error("Write the question.");
      if (opts.some((o) => !o) || new Set(opts).size !== opts.length) throw new Error("Give four different answers.");
      if (!opts.includes(q.answer)) throw new Error("Pick which answer is right.");
      await adminUpsert("questions", { ...q, options: opts, ...base() } as never);
      setEditing(null);
    });

  const drafts = (items ?? []).filter((q) => q.status !== "published");
  const live = (items ?? []).filter((q) => q.status === "published");

  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border border-black/10 bg-[#F7F9FF] p-4">
        <p className="text-sm font-bold">Draft questions with AI</p>
        <p className="mt-1 text-xs text-black/55">Uses the summary or transcript above. Every suggestion arrives as a draft — children only ever see questions a teacher has published.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold">
            How many
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="h-11 rounded-xl border border-black/10 bg-white px-2">
              {[5, 8, 10, 15, 20].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <button type="button" onClick={draft} disabled={!!busy} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blueBrand-600 px-4 text-sm font-bold text-white disabled:opacity-50">
            {busy === "draft" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Sparkles size={16} aria-hidden="true" />} Draft questions
          </button>
          <button
            type="button"
            onClick={() => setEditing({ id: "", ...base(), question: "", options: ["", "", "", ""], answer: "", explain: "", difficulty: "easy", source: "teacher", status: "draft" } as QuestionDoc)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-black/5 px-4 text-sm font-bold hover:bg-black/10"
          >
            <Plus size={16} aria-hidden="true" /> Write one yourself
          </button>
        </div>
        {err ? <p role="alert" className="mt-2 text-sm font-bold text-red-700">{err}</p> : null}
        {note ? <p role="status" className="mt-2 text-sm font-bold text-blueBrand-700">{note}</p> : null}
      </div>

      {editing ? <QuestionForm q={editing} busy={busy === "save"} onCancel={() => setEditing(null)} onSave={save} /> : null}

      {items === null ? (
        <p className="text-sm text-black/50">Loading questions…</p>
      ) : (
        <>
          <Section
            title={`Waiting for a teacher (${drafts.length})`}
            empty="No drafts. Draft some with AI or write your own."
            items={drafts}
            action={drafts.length > 1 ? <button type="button" disabled={!!busy} onClick={() => publish(drafts.map((d) => d.id), "published")} className="min-h-11 rounded-full bg-black/5 px-4 text-xs font-bold hover:bg-black/10">Publish all {drafts.length}</button> : null}
            render={(q) => (
              <>
                <button type="button" disabled={!!busy} onClick={() => publish([q.id], "published")} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-blueBrand-600 px-3 text-xs font-bold text-white"><Check size={14} aria-hidden="true" /> Publish</button>
                <button type="button" onClick={() => setEditing(q)} aria-label="Edit question" className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5"><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" disabled={!!busy} onClick={() => remove(q.id)} aria-label="Remove question" className="grid h-11 w-11 place-items-center rounded-full text-red-600 hover:bg-red-50"><Trash2 size={16} aria-hidden="true" /></button>
              </>
            )}
          />
          <Section
            title={`On the website (${live.length})`}
            empty="Nothing published yet — children see a 'questions coming soon' note under the video."
            items={live}
            render={(q) => (
              <>
                <button type="button" onClick={() => setEditing(q)} aria-label="Edit question" className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5"><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" disabled={!!busy} onClick={() => publish([q.id], "draft")} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-black/5 px-3 text-xs font-bold"><EyeOff size={14} aria-hidden="true" /> Hide</button>
              </>
            )}
          />
        </>
      )}
    </div>
  );
}

function Section({ title, empty, items, render, action }: { title: string; empty: string; items: QuestionDoc[]; render: (q: QuestionDoc) => React.ReactNode; action?: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wide text-black/55">{title}</h4>
        {action}
      </div>
      {items.length ? (
        <ul className="mt-2 grid gap-2">
          {items.map((q) => (
            <li key={q.id} className="rounded-2xl border border-black/10 bg-white p-3">
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{q.question}</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {q.options.map((o) => (
                      <li key={o} className={cn("rounded-full px-2.5 py-1 text-xs", o === q.answer ? "bg-blueBrand-600 font-bold text-white" : "bg-black/5")}>{o}</li>
                    ))}
                  </ul>
                  {q.explain ? <p className="mt-1.5 text-xs text-black/55">{q.explain}</p> : null}
                  <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-black/40">{q.difficulty}{q.source === "ai" ? " · AI draft" : ""}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">{render(q)}</div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-black/50">{empty}</p>
      )}
    </section>
  );
}

function QuestionForm({ q, busy, onSave, onCancel }: { q: QuestionDoc; busy: boolean; onSave: (q: QuestionDoc) => void; onCancel: () => void }) {
  const [d, setD] = useState<QuestionDoc>({ ...q, options: [...q.options, "", "", "", ""].slice(0, 4) });
  return (
    <div className="grid gap-3 rounded-2xl border-2 border-blueBrand-500/40 bg-white p-4">
      <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-black/55">
        Question
        <input className={input} value={d.question} onChange={(e) => setD({ ...d, question: e.target.value })} />
      </label>
      <fieldset className="grid gap-2">
        <legend className="text-xs font-bold uppercase tracking-wide text-black/55">Answers — tick the right one</legend>
        {d.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="radio" name="right" aria-label={`Answer ${i + 1} is right`} checked={!!o && d.answer === o} onChange={() => setD({ ...d, answer: o })} className="h-5 w-5" />
            <input
              className={input}
              value={o}
              aria-label={`Answer ${i + 1}`}
              onChange={(e) => {
                const opts = d.options.map((x, j) => (j === i ? e.target.value : x));
                setD({ ...d, options: opts, answer: d.answer === o ? e.target.value : d.answer });
              }}
            />
          </div>
        ))}
      </fieldset>
      <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-black/55">
        Why it&apos;s right (shown after answering)
        <textarea className={cn(input, "h-20 py-2")} value={d.explain ?? ""} onChange={(e) => setD({ ...d, explain: e.target.value })} />
      </label>
      <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-black/55">
        Level
        <select className={input} value={d.difficulty} onChange={(e) => setD({ ...d, difficulty: e.target.value as QuestionDoc["difficulty"] })}>
          {LEVELS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => onSave(d)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blueBrand-600 px-4 text-sm font-bold text-white disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />} {d.status === "published" ? "Save" : "Save as draft"}
        </button>
        <button type="button" onClick={onCancel} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-black/5 px-4 text-sm font-bold"><X size={16} aria-hidden="true" /> Cancel</button>
      </div>
    </div>
  );
}
