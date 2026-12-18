// Refreshes src/lib/cms/snapshot.json from the live CMS before each build, so the static HTML already
// carries the real (published, public) content and the page never swaps starter text for live text on load.
// Uses the same public RPC and publishable key as the browser — nothing private is read.
// If the database can't be reached (paused project, no network) the committed snapshot is kept as it is.
import { readFileSync, writeFileSync } from "node:fs";

const client = readFileSync(new URL("../src/lib/cms/client.ts", import.meta.url), "utf8");
const url = client.match(/SUPABASE_URL\s*=\s*"([^"]+)"/)?.[1];
const key = client.match(/SUPABASE_KEY\s*=\s*"([^"]+)"/)?.[1];
const OUT = new URL("../src/lib/cms/snapshot.json", import.meta.url);
// Collections that don't depend on today's date (lessons, events and posts stay live-only).
const COLS = ["settings", "classes", "teachers", "products", "mascots", "faqs", "milestones", "blocks", "heroes", "custompages", "units", "gallery", "resources"];

async function rpc(fn, col) {
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ col: `cm.${col}` }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`${fn} ${col}: HTTP ${r.status}`);
  return r.json();
}

try {
  if (!url || !key) throw new Error("Supabase URL or publishable key not found in client.ts");
  const collections = {};
  const starter = [];
  for (const col of [...COLS, "posts"]) {
    const items = await rpc("kh_public_collection", col);
    if (Array.isArray(items) && items.length) {
      if (col !== "posts") collections[col] = items; // live posts carry dates: they stay live-only
    } else if (!(await rpc("kh_public_has", col))) starter.push(col); // nothing saved yet → built-in starter content
  }
  if (!collections.settings) throw new Error("no settings returned");
  writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), source: "kh_public_collection (public, published content only)", collections, starter }));
  console.log(`[snapshot] refreshed: ${Object.entries(collections).map(([k, v]) => `${k} ${v.length}`).join(", ")}; starter content: ${starter.join(", ") || "none"}`);
} catch (e) {
  console.warn(`[snapshot] kept the committed snapshot (${e.message})`);
}
