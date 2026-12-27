// Makes public/heroes/<world>.webp (and -s for phones) from the live 3D hero worlds. Run after changing a world, its light or camera:
//   npm i --no-save esbuild playwright-core && node scripts/hero-stills/run.mjs [world …]
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url).pathname;
await build({ entryPoints: [`${root}scripts/hero-stills/entry.ts`], bundle: true, outfile: "/tmp/hero-stills.js", format: "iife", nodePaths: [`${root}node_modules`], alias: { "@": `${root}src` }, logLevel: "error" });
const map = [...readFileSync(`${root}src/components/three/worldMap.ts`, "utf8").matchAll(/^ {2}"?([\w-]+)"?: "(\w+)",$/gm)];
const worlds = new Map(map.map(([, page, world]) => [world, page]));
const want = process.argv.slice(2);
mkdirSync(`${root}public/heroes`, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log(e.message));
await p.route("http://stills.local/**", (r) => {
  const path = new URL(r.request().url()).pathname;
  return path === "/" ? r.fulfill({ contentType: "text/html", body: "<body>" }) : r.fulfill({ path: `${root}public${path}` });
});
await p.goto("http://stills.local/");
await p.addScriptTag({ path: "/tmp/hero-stills.js" });
for (const [world, page] of worlds) {
  if (want.length && !want.includes(world)) continue;
  for (const [suffix, size, small] of [["", 1100, false], ["-s", 720, true]]) {
    const url = await p.evaluate(([k, s, m]) => window.still(k, s, m), [page, size, small]);
    writeFileSync(`${root}public/heroes/${world}${suffix}.webp`, Buffer.from(url.split(",")[1], "base64"));
  }
  console.log(world);
}
await b.close();
