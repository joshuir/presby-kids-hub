"use client";

import { currentLessons } from "@/lib/format";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SEEDS } from "./seed";
import { isLive, type CollectionName, type DocFor } from "./types";

/**
 * Browser data layer. The site is static (InfinityFree), so all content is read from and
 * written to Supabase directly. Security is enforced inside the database: public visitors
 * can only read published content, and every admin write checks the signed-in user's
 * permissions server-side.
 */

export const SUPABASE_URL = "https://mqmqgjynkocnvfwwhrof.supabase.co";
export const SUPABASE_KEY = "sb_publishable_gBnSXC_6gYYwc4LSYD0KyA_2mOrrimy"; // publishable (safe in browser)

let client: SupabaseClient | null = null;
export function supa() {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "cm-cms-auth" },
    });
  }
  return client;
}

type ContentCol = Exclude<CollectionName, "leaderboard">;

/** This site keeps its content in its own namespace so other sites sharing the database are never affected. */
const NS = "cm.";
const ns = (col: string) => NS + col;

async function seedFor<C extends ContentCol>(col: C): Promise<DocFor<C>[]> {
  if (col === "questions") {
    const m = await import("./seed/questions.json");
    return (m.default as unknown) as DocFor<C>[];
  }
  return SEEDS[col] as DocFor<C>[];
}

function errMsg(e: unknown) {
  const m = (e as { message?: string })?.message ?? String(e);
  return m.replace(/^.*?ERROR:\s*/, "");
}

// ---------------- public ----------------

const cache = new Map<string, Promise<unknown>>();

/** Published content for the public site (drafts never leave the database). */
export { sameContent, snapshotOf } from "./snapshot";

export function getPublic<C extends ContentCol>(col: C): Promise<DocFor<C>[]> {
  const key = `pub:${col}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        let res: { data: unknown; error: unknown };
        try {
          res = await supa().rpc("kh_public_collection", { col: ns(col) });
        } catch (e) {
          res = { data: null, error: e };
        }
        if (res.error) {
          // Database unreachable (e.g. the Supabase project is paused): fall back to the built-in starter
          // content for collections that describe the ministry itself. People, events and posts never
          // fall back — placeholder names or invented dates must not appear as if they were real.
          if (!OFFLINE_OK.has(col)) throw new Error(errMsg(res.error));
          return starter(col);
        }
        const items = (res.data ?? []) as DocFor<C>[];
        if (items.length) return items;
        // Nothing saved yet → show the starter content
        const { data: has } = await supa().rpc("kh_public_has", { col: ns(col) });
        if (has) return items;
        return starter(col);
      })().catch((e) => {
        cache.delete(key);
        throw e;
      }),
    );
  }
  return cache.get(key) as Promise<DocFor<C>[]>;
}

/** Collections safe to show from the built-in starter content when the database can't be reached. */
const OFFLINE_OK = new Set<string>(["classes", "lessons", "units", "questions", "mascots", "products", "heroes", "pages", "blocks", "resources"]);

/** The built-in starter content for a collection, with the same visibility rules as the database. */
async function starter<C extends ContentCol>(col: C): Promise<DocFor<C>[]> {
        const seed = await seedFor(col);
        const live = seed.filter(
          (d) => isLive(d as never) || (["lessons", "events", "posts"].includes(col) && (d as { status?: string }).status === "archived"),
        );
        // families only see each class's current lesson (same rule as the database)
        if (col === "lessons") return currentLessons(live as never) as unknown as DocFor<C>[];
        if (col === "resources") return live.filter((d) => ((d as { visibility?: string }).visibility ?? "public") === "public");
        return live as DocFor<C>[];
}

export async function getLeaderboard() {
  const { data, error } = await supa().rpc("kh_leaderboard_top");
  if (error) throw new Error(errMsg(error));
  return (data ?? []) as Array<{
    id: string; name: string; mascot: string; mascotColor: string; xp: number; streak: number; achievements: string[]; bestRound: number;
  }>;
}

export async function submitScore(p: Record<string, unknown>) {
  const { data, error } = await supa().rpc("kh_submit_score", { p });
  if (error) throw new Error(errMsg(error));
  return data as number;
}

export async function submitForm(kind: "contact" | "register" | "order" | "subscribe", data: Record<string, unknown>) {
  const { error } = await supa().rpc("kh_submit_form", { kind, data: { ...data, site: "cm" } });
  if (error) throw new Error(errMsg(error));
}

// ---------------- admin ----------------

export type WhoAmI =
  | { admin: true; email: string; name: string; role: "owner" | "subadmin"; permissions: string[]; avatar?: string | null }
  | { admin: false; email?: string; ownerExists: boolean };

export async function whoami(): Promise<WhoAmI | null> {
  const { data: s } = await supa().auth.getSession();
  if (!s.session) return null;
  const { data, error } = await supa().rpc("kh_whoami");
  if (error) throw new Error(errMsg(error));
  return data as WhoAmI;
}

async function adminRaw<C extends ContentCol>(col: C): Promise<{ value: DocFor<C>[]; version: number }> {
  const { data, error } = await supa().rpc("kh_admin_get", { col: ns(col) });
  if (error) throw new Error(errMsg(error));
  if (!data) {
    const seed = await seedFor(col);
    const ts = new Date().toISOString();
    return { value: seed.map((d) => ({ createdAt: ts, updatedAt: ts, ...d })), version: -1 };
  }
  return data as { value: DocFor<C>[]; version: number };
}

/** Items plus whether the collection has ever been saved (false = still the starter content). */
export async function adminListMeta<C extends ContentCol>(col: C) {
  const r = await adminRaw(col);
  return { items: r.value, saved: r.version !== -1 };
}

/** All items including drafts (admins only). */
export async function adminList<C extends ContentCol>(col: C) {
  return (await adminRaw(col)).value;
}

/** Read-modify-write with conflict detection, retried a few times. */
export async function adminMutate<C extends ContentCol>(col: C, fn: (docs: DocFor<C>[]) => DocFor<C>[]) {
  let last: unknown;
  for (let i = 0; i < 4; i++) {
    const { value, version } = await adminRaw(col);
    const next = fn([...value]);
    const { error } = await supa().rpc("kh_admin_put", { col: ns(col), v: next, expected: version });
    if (!error) {
      cache.delete(`pub:${col}`);
      return next;
    }
    last = error;
    if ((error as { code?: string }).code !== "40001") break;
    await new Promise((r) => setTimeout(r, 200 * (i + 1)));
  }
  throw new Error(errMsg(last));
}

const slug = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";

export async function adminUpsert<C extends ContentCol>(col: C, doc: Partial<DocFor<C>> & Record<string, unknown>) {
  const ts = new Date().toISOString();
  if (!doc.id) doc.id = `${slug(String(doc.title ?? doc.name ?? doc.question ?? "item"))}-${Date.now().toString(36)}`;
  let saved = doc as DocFor<C>;
  await adminMutate(col, (docs) => {
    const i = docs.findIndex((d) => d.id === doc.id);
    if (i >= 0) {
      saved = { ...docs[i], ...doc, updatedAt: ts } as DocFor<C>;
      docs[i] = saved;
    } else {
      saved = { ...doc, createdAt: ts, updatedAt: ts } as DocFor<C>;
      docs.unshift(saved);
    }
    return docs;
  });
  return saved;
}

export async function adminUpsertMany<C extends ContentCol>(col: C, items: Array<Record<string, unknown>>) {
  const ts = new Date().toISOString();
  const stamp = Date.now().toString(36);
  items.forEach((d, i) => {
    if (!d.id) d.id = `${slug(String(d.question ?? d.title ?? d.name ?? "item"))}-${stamp}${i}`;
  });
  await adminMutate(col, (docs) => {
    for (const d of items) docs.unshift({ ...d, createdAt: ts, updatedAt: ts } as DocFor<C>);
    return docs;
  });
}

/** Change several items at once (bulk publish, reorder…). */
export async function adminPatchMany<C extends ContentCol>(col: C, patches: Record<string, Record<string, unknown>>) {
  const ts = new Date().toISOString();
  await adminMutate(col, (docs) => docs.map((d) => (patches[d.id] ? ({ ...d, ...patches[d.id], updatedAt: ts } as DocFor<C>) : d)));
}

export async function adminDeleteMany(col: ContentCol, ids: string[]) {
  const set = new Set(ids);
  await adminMutate(col, (docs) => docs.filter((d) => !set.has(d.id)));
}

export async function adminDelete(col: ContentCol, id: string) {
  await adminMutate(col, (docs) => docs.filter((d) => d.id !== id));
}

export async function adminReset(col: ContentCol) {
  const seed = await seedFor(col);
  await adminMutate(col, () => seed as never);
}

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supa().rpc(fn, args);
  if (error) throw new Error(errMsg(error));
  return data as T;
}

// ---------------- media ----------------

export function mediaUrl(path: string) {
  return supa().storage.from("media").getPublicUrl(path).data.publicUrl;
}

/** Adds Supabase's download flag so the browser saves the file instead of opening it. */
export function downloadUrl(url: string) {
  if (url.includes("/storage/v1/object/public/")) return url + (url.includes("?") ? "&" : "?") + "download=";
  return url;
}

// ---------------- safe uploads ----------------

const MB = 1024 * 1024;
const TYPES: Record<string, string[]> = {
  image: ["jpg", "jpeg", "png", "webp", "gif"],
  video: ["mp4", "webm", "mov"],
  audio: ["mp3", "m4a", "wav"],
  doc: ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt"],
  model: ["glb"],
};
const MIME_OK = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|x-m4a|wav|x-wav)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|presentationml\.presentation|spreadsheetml\.sheet)|vnd\.ms-(powerpoint|excel))|text\/plain|model\/gltf-binary|application\/octet-stream)$/;

/** Checks a file before upload: allowed type (by extension and browser-reported type) and size. Throws a friendly message. */
export function checkUpload(file: File, maxMb = 50) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const allowed = Object.values(TYPES).flat();
  if (!allowed.includes(ext)) throw new Error(`“.${ext}” files can’t be uploaded. Use images (JPG, PNG, WebP, GIF), video (MP4, WebM, MOV), audio (MP3, M4A, WAV) documents (PDF, Word, PowerPoint, Excel, TXT) or 3D models (GLB).`);
  if (file.type === "application/octet-stream" && ext !== "glb") throw new Error("That file type isn’t allowed.");
  if (file.type && !MIME_OK.test(file.type)) throw new Error("That file type isn’t allowed.");
  if (file.size > maxMb * MB) throw new Error(`That file is ${(file.size / MB).toFixed(1)} MB — the limit is ${maxMb} MB.`);
  if (!file.size) throw new Error("That file is empty.");
}

const safeName = (name: string) => name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+/, "").slice(-60) || "file";
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");

export async function uploadMedia(file: File) {
  checkUpload(file, 50);
  const isGlb = file.name.toLowerCase().endsWith(".glb");
  if (isGlb) {
    // a real binary glTF starts with the bytes "glTF"
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (String.fromCharCode(...head) !== "glTF") throw new Error("That doesn’t look like a GLB 3D model. Export it from Blender (File → Export → glTF 2.0, format: GLB).");
  }
  const safe = safeName(file.name);
  const path = `cm/${Date.now().toString(36)}-${rand()}-${safe}`;
  const { error } = await supa().storage.from("media").upload(path, file, {
    contentType: isGlb ? "model/gltf-binary" : file.type || undefined,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(errMsg(error));
  return mediaUrl(path);
}

export async function listMedia() {
  const { data, error } = await supa().storage.from("media").list("cm", { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw new Error(errMsg(error));
  return (data ?? []).filter((f) => f.id).map((f) => ({ key: `cm/${f.name}`, url: mediaUrl(`cm/${f.name}`) }));
}

export async function deleteMedia(key: string) {
  const { error } = await supa().storage.from("media").remove([key]);
  if (error) throw new Error(errMsg(error));
}

// ---------------- reactions & comments ----------------

/** The quick-pick reactions; visitors can also add any emoji of their own with "+". */
export const REACTIONS = ["❤️", "🙏", "🙌", "👏", "😊", "🥰", "😂", "😮", "🔥", "🎉", "✨", "🌟", "🌈", "🕊️", "💪", "🤗"] as const;
export type Reaction = string;
/** The first emoji in a piece of text (one grapheme: skin tones, flags and family emoji stay whole), or "" if there is none. */
export function firstEmoji(text: string): string {
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((x) => x.segment) : Array.from(text);
  for (const g of seg) if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g) && !/[A-Za-z0-9<>]/.test(g)) return g;
  return "";
}
export type CommentItem = { id: number; name: string; body: string; reply?: string | null; replyBy?: string | null; createdAt: string };

let reactionsP: Promise<Record<string, Record<string, number>>> | null = null;
/** Live reaction totals for every post (one request, shared). */
export function getReactionTotals(fresh = false) {
  if (!reactionsP || fresh) {
    // an empty answer (null) counts as "no reactions yet", never a crash
    reactionsP = rpc<Record<string, Record<string, number>> | null>("cm_reactions").then((x) => x ?? {}).catch(() => {
      reactionsP = null;
      return {};
    });
  }
  return reactionsP;
}

export async function react(postId: string, emoji: Reaction, delta: 1 | -1) {
  return rpc<number>("cm_react", { pid: postId, emoji, delta });
}

let countsP: Promise<Record<string, number>> | null = null;
export function getCommentCounts(fresh = false) {
  if (!countsP || fresh) {
    countsP = rpc<Record<string, number> | null>("cm_comment_counts").then((x) => x ?? {}).catch(() => {
      countsP = null;
      return {};
    });
  }
  return countsP;
}

export function getComments(postId: string) {
  return rpc<CommentItem[]>("cm_comments", { pid: postId });
}

/** A per-browser random id used only for rate-limiting comments. */
export function clientId() {
  const k = "cm-client-id";
  try {
    let v = localStorage.getItem(k);
    if (!v) {
      v = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2, 12);
  }
}

export function addComment(postId: string, name: string, body: string) {
  return rpc<string>("cm_comment_add", { pid: postId, nm: name, txt: body, cid: clientId() });
}

export type AdminComment = CommentItem & { postId: string; status: "pending" | "approved" | "rejected"; flagged: boolean; flagReason?: string | null };
export const adminComments = () => rpc<AdminComment[]>("cm_admin_comments");
export const adminSetComment = (id: number, status: AdminComment["status"], reply: string, remove = false) =>
  rpc("cm_admin_comment_set", { cid: id, st: status, rep: reply, remove });

/** Public calendar feed (Google / Apple / Outlook subscribe to this and refresh automatically). */
export const CALENDAR_FEED = `${SUPABASE_URL}/functions/v1/cm-calendar`;

// ---------------- shop orders ----------------
export type OrderItem = { productId: string; name: string; colour: string; hex?: string; size: string; qty: number; unit: number; line: number; image?: string };
export type Order = {
  id: string;
  ref: string;
  createdAt: string;
  updatedAt: string;
  customer: { name: string; phone: string; email: string };
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  fulfilment: { method: "delivery" | "collection"; area?: string; address?: string; point?: string; notes?: string };
  payProvider: "paystack" | "flutterwave" | "later" | string;
  payStatus: "pending" | "due" | "paid" | "failed" | "refunded" | "expired" | string;
  payRef?: string;
  paidAt?: string;
  status: "new" | "confirmed" | "ready" | "out_for_delivery" | "completed" | "cancelled" | string;
  notes?: string;
  history?: Array<{ at: string; by: string; status?: string; pay?: string; note?: string }>;
  stockReserved?: boolean;
};
export type NewOrder = {
  customer: { name: string; phone: string; email: string };
  items: Array<{ productId: string; colour: string; size: string; qty: number }>;
  fulfilment: { method: "delivery" | "collection"; area?: string; address?: string; point?: string; notes?: string };
  provider: "paystack" | "flutterwave" | "later";
};
export type CreatedOrder = { ref: string; total: number; currency: string; provider: string; mode: "test" | "live"; email: string; name: string; phone: string };

/** Prices, stock and delivery fees are worked out again on the server — the browser can't change them. */
export const createOrder = (o: NewOrder) => rpc<CreatedOrder>("cm_order_create", { p: { ...o, clientId: clientId() } });
export const getOrder = (ref: string, contact: string) => rpc<Order>("cm_order_get", { r: ref, contact });
/** Test mode only (CMS → Shop → Payment mode = test): completes the payment without money changing hands. */
export const demoPay = (ref: string, contact: string) => rpc<Order>("cm_order_demo_pay", { r: ref, contact });
export const adminOrders = () => rpc<Order[]>("cm_admin_orders");
export const adminUpdateOrder = (id: string, status: string | null, pay: string | null, note: string | null) =>
  rpc<Order>("cm_admin_order_update", { oid: id, st: status, pay, note });

/** Ask the server to confirm a card / Mobile Money payment with Paystack or Flutterwave. */
export async function verifyPayment(body: { ref: string; provider: "paystack" | "flutterwave"; reference?: string; transactionId?: string | number }) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/cm-pay-verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; order?: Order; error?: string };
  if (!r.ok) throw new Error(j.error === "not_configured" ? "Online payments aren't switched on yet — the ministry will contact you." : j.error || "Payment could not be confirmed");
  return j.order as Order;
}

// ---------------- sub-admin logins ----------------

/** Sub-admins sign in with a username; their login address is private and never receives email. */
export const STAFF_DOMAIN = "staff.cm.invalid";
export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
/** What someone typed on the sign-in screen → the address the login service uses. */
export const loginEmail = (id: string) => {
  const v = id.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@${STAFF_DOMAIN}`;
};
/** Login address → what to show people (the username for sub-admins). */
export const loginLabel = (email: string) => (email ?? "").replace(new RegExp(`@${STAFF_DOMAIN.replace(/\./g, "\\.")}$`), "");

export type StaffAction =
  | { action: "create"; username: string; name: string; password: string; permissions: string[]; mustChange?: boolean }
  | { action: "update"; email: string; username: string; name: string; permissions: string[]; active: boolean; password?: string; mustChange?: boolean }
  | { action: "delete"; email: string };

/** Main admin only: create / edit / reset / deactivate / remove a sub-admin's login. */
export async function staffAction(body: StaffAction): Promise<{ ok: true; email?: string }> {
  const { data: s } = await supa().auth.getSession();
  const token = s.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  const r = await fetch(`${SUPABASE_URL}/functions/v1/cm-staff`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; email?: string; error?: string };
  if (!r.ok || !j.ok) throw new Error(j.error || "Couldn’t save — please try again.");
  return { ok: true, email: j.email };
}

// ---------------- resource vault (private files) ----------------

/** Uploads to the private vault. Returns the stored path and file details. */
export async function uploadVault(file: File) {
  checkUpload(file, 100);
  const path = `v/${new Date().getFullYear()}/${Date.now().toString(36)}-${rand()}-${safeName(file.name)}`;
  const { error } = await supa().storage.from("vault").upload(path, file, { contentType: file.type || undefined, cacheControl: "3600", upsert: false });
  if (error) throw new Error(errMsg(error));
  return { path, name: file.name, type: file.type, size: file.size };
}

/**
 * A short-lived link to a vault file. The database decides: public resources open for everyone,
 * teacher resources only for signed-in teachers/admins, admin resources only for vault managers.
 */
export async function vaultLink(path: string, downloadName?: string) {
  const { data, error } = await supa().storage.from("vault").createSignedUrl(path, 300, downloadName ? { download: downloadName } : undefined);
  if (error || !data?.signedUrl) throw new Error(/not.?found|row-level|permission|unauthori/i.test(errMsg(error)) ? "You don’t have access to this file." : errMsg(error) || "Couldn’t open the file.");
  return data.signedUrl;
}

export async function deleteVault(path: string) {
  const { error } = await supa().storage.from("vault").remove([path]);
  if (error) throw new Error(errMsg(error));
}

/** Teacher/admin-only resources (the database checks who is asking). */
export async function restrictedResources(): Promise<DocFor<"resources">[] | null> {
  const { data: s } = await supa().auth.getSession();
  if (!s.session) return null;
  const { data, error } = await supa().rpc("cm_resources_restricted");
  if (error) return null;
  return (data ?? []) as DocFor<"resources">[];
}

// ---------------- Watch & learn: AI-drafted questions ----------------

export type DraftQuestion = { question: string; options: string[]; answer: string; explain: string; difficulty: "easy" | "medium" | "hard" | "expert" };

/**
 * Asks the cm-ai-questions function (admins who manage questions only) to draft questions from a video's
 * summary or transcript. Nothing is published: the CMS saves the drafts for a teacher to check.
 */
export async function draftVideoQuestions(body: { title: string; ref?: string; text: string; count: number; ageGroup?: string; existing?: string[] }) {
  const { data: s } = await supa().auth.getSession();
  const token = s.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  let r: Response;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/cm-ai-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn’t reach the question helper. Check your connection and try again.");
  }
  if (r.status === 404) throw new Error("The question helper isn’t set up on the server yet.");
  const j = (await r.json().catch(() => ({}))) as { questions?: DraftQuestion[]; error?: string };
  if (!r.ok || !j.questions) throw new Error(j.error || "Couldn’t draft questions — please try again.");
  return j.questions;
}

// ---------------- Kids' wall (children's and families' posts, all moderated) ----------------

export type CommunityPost = {
  id: string; kind: "child" | "parent"; name: string; className?: string | null; body: string; createdAt: string; edited: boolean;
  status?: "pending" | "approved" | "rejected"; note?: string | null; editedAt?: string | null;
};

/** A private random key kept on this device: it proves "this is my post" for editing and deleting. Only its hash is stored. */
export function postToken() {
  const k = "cm-post-token";
  try {
    let v = localStorage.getItem(k);
    if (!v || v.length < 32) {
      const b = new Uint8Array(24);
      crypto.getRandomValues(b);
      v = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return "";
  }
}
export const communityPosts = () => rpc<CommunityPost[]>("cm_posts_public");
export const myCommunityPosts = () => rpc<CommunityPost[]>("cm_posts_mine", { tok: postToken() });
export const addCommunityPost = (nm: string, cls: string, txt: string) => rpc<CommunityPost>("cm_post_add", { kind: "child", nm, cls, txt, tok: postToken() });
export const editCommunityPost = (pid: string, txt: string) => rpc<CommunityPost>("cm_post_edit", { pid, txt, tok: postToken() });
export const deleteCommunityPost = (pid: string) => rpc<void>("cm_post_delete", { pid, tok: postToken() });
export const adminCommunityPosts = () => rpc<Array<Omit<CommunityPost, "status"> & { flagged: boolean; flagReason?: string | null; moderatedBy?: string | null; status: string }>>("cm_admin_posts");
export const adminSetCommunityPost = (pid: string, st: "approved" | "rejected" | "pending", nt = "") => rpc<void>("cm_admin_post_set", { pid, st, nt });

// own comments: edit (goes back for review) and delete
export const myComments = () => rpc<Array<{ id: number; postId: string; body: string; status: string; editedAt?: string | null }>>("cm_comments_mine", { cli: clientId() });
export const editComment = (cid: number, txt: string) => rpc<string>("cm_comment_edit", { cid, cli: clientId(), txt });
export const deleteComment = (cid: number) => rpc<void>("cm_comment_delete", { cid, cli: clientId() });

// admin profile (own name and picture or emoji avatar)
export const saveProfile = (nm: string, av: string) => rpc<unknown>("kh_profile_save", { nm, av });

/** True when the database doesn't have a function yet (a pending migration). */
export const notReady = (e: unknown) => /could not find the function|does not exist|PGRST202/i.test(String((e as Error)?.message ?? e));

// ---------------- Clothing: AI colour detection (suggestions only) ----------------

export type AiColours = { colours: Array<{ name: string; hex: string; family: string | null; share: number }>; printColour: string | null; category: string | null; confidence: string };

/** Asks the cm-ai-product function (shop admins only) to read a media-library photo. It suggests; the admin decides what to save. */
export async function aiProductColours(photo: string) {
  const { data: s } = await supa().auth.getSession();
  const token = s.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  let r: Response;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/cm-ai-product`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ photo }),
    });
  } catch {
    throw new Error("Couldn’t reach the colour helper. Check your connection and try again.");
  }
  if (r.status === 404) throw new Error("AI colour detection isn’t set up on the server yet — the automatic detection above still works.");
  const j = (await r.json().catch(() => ({}))) as AiColours & { error?: string };
  if (!r.ok || !j.colours) throw new Error(j.error || "Couldn’t read the colours — please try again.");
  return j;
}
