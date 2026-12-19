// Drafts quiz questions for one Bible video from its summary or transcript (Video learning, CMS).
// Signed-in admins who manage questions only. Nothing here is shown to children: the CMS saves every
// suggestion as a DRAFT question, and a teacher reads, edits and publishes it before it appears.
// The Anthropic key is a Supabase secret (ANTHROPIC_API_KEY) — it never reaches the browser.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (m: string, status = 400) => json({ error: m }, status);
const LEVELS = ["easy", "medium", "hard", "expert"] as const;
const AGE: Record<string, string> = {
  littles: "children aged 3–6 (very short, simple words; mostly easy questions)",
  explorers: "children aged 7–9 (simple sentences; easy and medium questions)",
  champions: "children aged 10–13 (can handle hard and expert questions with Bible references)",
  all: "children aged 3–13 (a spread of easy, medium, hard and expert questions)",
};

type Draft = { question: string; options: string[]; answer: string; explain: string; difficulty: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  const model = Deno.env.get("CM_AI_MODEL") || "claude-sonnet-5-5";
  const authz = req.headers.get("Authorization") ?? "";
  if (!authz.startsWith("Bearer ")) return fail("Please sign in again.", 401);

  // only admins who may edit questions (the owner, or a sub-admin with the "questions" section)
  const me = createClient(url, anon, { global: { headers: { Authorization: authz } }, auth: { persistSession: false } });
  const { data: who, error: whoErr } = await me.rpc("kh_whoami");
  const allowed = !whoErr && who?.admin && (who.role === "owner" || (Array.isArray(who.permissions) && who.permissions.includes("questions")));
  if (!allowed) return fail("Only admins who manage Bible questions can use this.", 403);
  if (!key) return fail("AI question drafting isn't switched on yet. Add the ANTHROPIC_API_KEY secret in Supabase → Edge Functions → Secrets.", 503);

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return fail("Bad request");
  }
  const title = String(b.title ?? "").trim().slice(0, 160);
  const ref = String(b.ref ?? "").trim().slice(0, 80);
  const text = String(b.text ?? "").trim().slice(0, 24000);
  const count = Math.max(3, Math.min(20, Number(b.count) || 8));
  const age = AGE[String(b.ageGroup ?? "all")] ?? AGE.all;
  const avoid = (Array.isArray(b.existing) ? b.existing : []).filter((x): x is string => typeof x === "string").slice(0, 60);
  if (text.length < 80) return fail("Paste the video's summary or transcript first (at least a few sentences).");

  const prompt = `You write quiz questions for a church children's ministry website (Presbyterian Church, Accra, Ghana).
A child has just watched this Bible video. Write ${count} multiple-choice questions that can be answered ONLY from what this video says or shows, for ${age}.

Video title: ${title || "(untitled)"}
Bible passage: ${ref || "(not given)"}
Video summary or transcript:
"""
${text}
"""

Rules:
- Every question must be about this specific video, faithful to the Bible passage, and kind and age-appropriate.
- Exactly 4 options per question, one clearly correct; the wrong options must be plausible and about the same length as the right one.
- "explain" says in one or two short sentences why the answer is right, with the verse reference where possible.
- "difficulty" is one of: easy, medium, hard, expert.
- No trick questions, no questions about the narrator or the video production, no personal questions about the child.
${avoid.length ? `- Do not repeat these existing questions:\n${avoid.map((q) => `  - ${q}`).join("\n")}` : ""}

Reply with JSON only, no other text: {"questions":[{"question":"…","options":["…","…","…","…"],"answer":"(exact text of the right option)","explain":"…","difficulty":"easy"}]}`;

  let out: Response;
  try {
    out = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 6000, messages: [{ role: "user", content: prompt }] }),
    });
  } catch {
    return fail("Couldn't reach the AI service. Try again in a minute.", 502);
  }
  if (!out.ok) {
    const t = await out.text().catch(() => "");
    console.error("anthropic", out.status, t.slice(0, 500));
    return fail(out.status === 401 ? "The AI key was refused — check the ANTHROPIC_API_KEY secret." : "The AI service didn't answer. Try again in a minute.", 502);
  }
  const res = await out.json();
  const raw = (res?.content ?? []).map((c: { type: string; text?: string }) => (c.type === "text" ? c.text : "")).join("");
  const m = raw.match(/\{[\s\S]*\}/);
  let list: Draft[] = [];
  try {
    list = (JSON.parse(m ? m[0] : raw).questions ?? []) as Draft[];
  } catch {
    return fail("The AI's answer couldn't be read. Try again.", 502);
  }
  // keep only well-formed questions
  const clean = list
    .map((q) => ({
      question: String(q?.question ?? "").trim().slice(0, 300),
      options: (Array.isArray(q?.options) ? q.options : []).map((o) => String(o).trim().slice(0, 160)).slice(0, 4),
      answer: String(q?.answer ?? "").trim(),
      explain: String(q?.explain ?? "").trim().slice(0, 500),
      difficulty: LEVELS.includes(q?.difficulty as (typeof LEVELS)[number]) ? q.difficulty : "medium",
    }))
    .filter((q) => q.question && q.options.length === 4 && new Set(q.options).size === 4 && q.options.includes(q.answer));
  if (!clean.length) return fail("The AI didn't return usable questions. Add more detail to the summary and try again.", 502);
  return json({ questions: clean, model });
});
