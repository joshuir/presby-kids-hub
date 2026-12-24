// Checks the built site in out/. Run `npm run build` first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const OUT = "out";
const files = readdirSync(OUT, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(OUT, join(e.parentPath, e.name)));
const pages = files.filter((f) => f.endsWith(".html"));
const read = (f) => readFileSync(join(OUT, f), "utf8");
const onDisk = (path) => {
  const p = decodeURIComponent(path.split(/[?#]/)[0]).replace(/^\/|\/$/g, "");
  return [p || "index.html", `${p}.html`, join(p, "index.html")].some((x) => existsSync(join(OUT, x)) && !x.endsWith("/"));
};

test("the main pages were built", () => {
  for (const p of ["index", "about/index", "classes/index", "events/index", "blog/index", "gallery/index", "games/index", "collection/index", "contact/index", "privacy/index", "safeguarding/index", "admin/index", "404"])
    assert.ok(existsSync(join(OUT, `${p}.html`)), `${p}.html is missing`);
});

test("every page has a language, a title and at most one main heading", () => {
  for (const f of pages) {
    const html = read(f);
    assert.match(html, /<html[^>]* lang="/, `${f} has no language`);
    assert.match(html, /<title>[^<]+<\/title>/, `${f} has no title`);
    assert.ok((html.match(/<h1[\s>]/g) ?? []).length <= 1, `${f} has more than one h1`);
  }
});

test("links and files used by the pages exist", () => {
  const missing = new Set();
  for (const f of pages) for (const [, url] of read(f).matchAll(/(?:href|src)="(\/[^"/][^"]*|\/)"/g)) if (!onDisk(url)) missing.add(`${url} (in ${f})`);
  assert.deepEqual([...missing], []);
});

test("staff pages ask search engines to stay out", () => {
  assert.match(read("robots.txt"), /Disallow: \/admin/);
  const admin = JSON.parse(readFileSync("vercel.json", "utf8")).headers.find((h) => h.source.startsWith("/admin"));
  assert.ok(admin.headers.some((h) => h.key === "X-Robots-Tag" && h.value.includes("noindex")));
});

test("security headers are set for every page", () => {
  const all = JSON.parse(readFileSync("vercel.json", "utf8")).headers.find((h) => h.source === "/(.*)").headers.map((h) => h.key);
  for (const k of ["Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options", "Strict-Transport-Security", "Referrer-Policy"]) assert.ok(all.includes(k), `${k} is missing`);
});

test("no private keys reach the browser", () => {
  const SECRET = /(sb_secret_|sk_live_|sk_test_|FLWSECK[-_]|sk-ant-)[\w-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY/;
  for (const f of files.filter((x) => /\.(js|html|txt|json)$/.test(x))) {
    const text = read(f);
    assert.ok(!SECRET.test(text), `${f} looks like it holds a private key`);
    for (const [, body] of text.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) assert.ok(!Buffer.from(body, "base64url").toString().includes("service_role"), `${f} holds an admin database key`);
  }
});
