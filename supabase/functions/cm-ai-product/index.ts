// Reads a clothing photo with Claude (vision) and suggests its colours and shop category (Clothing collection, CMS).
// Signed-in admins who manage the shop only. It only SUGGESTS: the CMS shows the answer and an admin decides what to save.
// Only photos already in this project's public media bucket are accepted (no fetching arbitrary URLs).
// The Anthropic key is a Supabase secret (ANTHROPIC_API_KEY) — it never reaches the browser.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (m: string, status = 400) => json({ error: m }, status);
const CATS = ["tee", "hoodie", "longsleeve", "cap", "accessory", "souvenir", "other"] as const;
const FAMILIES = ["Black", "White", "Grey", "Navy", "Blue", "Sky blue", "Teal", "Green", "Olive", "Yellow", "Orange", "Red", "Maroon", "Pink", "Purple", "Brown", "Cream"];
const MEDIA_TYPES: Record<string, string> = { "image/jpeg": "image/jpeg", "image/png": "image/png", "image/webp": "image/webp", "image/gif": "image/gif" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  const model = Deno.env.get("CM_AI_MODEL") || "claude-sonnet-5-5";
  const authz = req.headers.get("Authorization") ?? "";
  if (!authz.startsWith("Bearer ")) return fail("Please sign in again.", 401);

  const me = createClient(url, anon, { global: { headers: { Authorization: authz } }, auth: { persistSession: false } });
  const { data: who, error: whoErr } = await me.rpc("kh_whoami");
  const allowed = !whoErr && who?.admin && (who.role === "owner" || (Array.isArray(who.permissions) && (who.permissions.includes("products") || who.permissions.includes("shop"))));
  if (!allowed) return fail("Only admins who manage the shop can use this.", 403);
  if (!key) return fail("AI colour detection isn't switched on yet. Add the ANTHROPIC_API_KEY secret in Supabase → Edge Functions → Secrets.", 503);

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return fail("Bad request");
  }
  const photo = String(b.photo ?? "");
  const prefix = `${url}/storage/v1/object/public/media/`;
  if (!photo.startsWith(prefix) || photo.includes("..")) return fail("Upload the photo to the media library first, then try again.");

  const img = await fetch(photo).catch(() => null);
  if (!img || !img.ok) return fail("Couldn't open that photo.", 502);
  const type = MEDIA_TYPES[(img.headers.get("content-type") || "").split(";")[0].trim()];
  if (!type) return fail("Use a JPG, PNG, WebP or GIF photo.");
  const buf = new Uint8Array(await img.arrayBuffer());
  if (buf.length > 5 * 1024 * 1024) return fail("That photo is over 5 MB — upload a smaller copy for colour detection.");
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const data = btoa(bin);

  const prompt = `This is a product photo for a church children's ministry clothing shop (T-shirts, hoodies, caps, bags, souvenirs).
Look only at the product itself, not the background, model's skin or props.
Reply with JSON only:
{"colours":[{"name":"short shop colour name, e.g. Navy, Royal blue, Sunshine yellow","hex":"#RRGGBB","family":"one of ${FAMILIES.join(", ")}","share":0.0-1.0}],
 "printColour":"#RRGGBB of the main print/logo on the product, or null",
 "category":"one of ${CATS.join(", ")}",
 "confidence":"high | medium | low"}
List the garment's main fabric colour first, at most 4 colours, shares adding up to about 1.`;

  let out: Response;
  try {
    out = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model,
        max_tokens: 800,
        messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: type, data } }, { type: "text", text: prompt }] }],
      }),
    });
  } catch {
    return fail("Couldn't reach the AI service. Try again in a minute.", 502);
  }
  if (!out.ok) {
    console.error("anthropic", out.status, (await out.text().catch(() => "")).slice(0, 500));
    return fail(out.status === 401 ? "The AI key was refused — check the ANTHROPIC_API_KEY secret." : "The AI service didn't answer. Try again in a minute.", 502);
  }
  const res = await out.json();
  const raw = (res?.content ?? []).map((c: { type: string; text?: string }) => (c.type === "text" ? c.text : "")).join("");
  const m = raw.match(/\{[\s\S]*\}/);
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(m ? m[0] : raw);
  } catch {
    return fail("The AI's answer couldn't be read. Try again.", 502);
  }
  const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : null);
  const colours = (Array.isArray(j.colours) ? j.colours : [])
    .map((c: Record<string, unknown>) => ({
      name: String(c?.name ?? "").trim().slice(0, 40),
      hex: hex(c?.hex),
      family: FAMILIES.includes(String(c?.family)) ? String(c.family) : null,
      share: Math.max(0, Math.min(1, Number(c?.share) || 0)),
    }))
    .filter((c) => c.name && c.hex)
    .slice(0, 4);
  if (!colours.length) return fail("The AI couldn't find the product's colours in that photo.", 502);
  const category = CATS.includes(j.category as (typeof CATS)[number]) ? j.category : null;
  return json({ colours, printColour: hex(j.printColour), category, confidence: ["high", "medium", "low"].includes(String(j.confidence)) ? j.confidence : "medium", model });
});
