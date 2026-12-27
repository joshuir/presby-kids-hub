// Makes public/mascots/<kind>-<mood>.webp from the live 3D characters. Run after changing a character:
//   npm i --no-save esbuild playwright-core && node scripts/mascot-stills/run.mjs [kind …]
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
await build({ entryPoints: [`${root}scripts/mascot-stills/entry.tsx`], bundle: true, outfile: "/tmp/stills.js", format: "esm", jsx: "automatic", nodePaths: [`${root}node_modules`], alias: { "@": `${root}src` }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error" });
const all = [...readFileSync(`${root}src/components/three/mascot/palette.ts`, "utf8").matchAll(/"(\w+)#[0-9A-F]{6}#/g)].map((m) => m[1]);
const kinds = process.argv.length > 2 ? process.argv.slice(2) : all;
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
for (const k of kinds) {
  const p = await b.newPage({ viewport: { width: 1700, height: 700 } });
  p.on("pageerror", (e) => console.log(k, e.message));
  await p.goto(`about:blank#kind=${k}`);
  await p.setContent("<style>.absolute{position:absolute}.relative{position:relative;display:inline-block}.inset-0{inset:0}</style><div id=r></div>");
  await p.addScriptTag({ path: "/tmp/stills.js", type: "module" });
  await p.waitForFunction(() => document.querySelectorAll("canvas.opacity-100").length === 5, null, { timeout: 60000 });
  await p.waitForTimeout(3600); // jumps and waves have settled into their final pose
  const pics = await p.evaluate(() => [...document.querySelectorAll("[data-mood]")].map((s) => [s.dataset.mood, s.querySelector("canvas").toDataURL("image/webp", 0.88)]));
  for (const [m, url] of pics) writeFileSync(`${root}public/mascots/${k}-${m}.webp`, Buffer.from(url.split(",")[1], "base64"));
  await p.close();
}
await b.close();
console.log(kinds.length, "mascots done");
