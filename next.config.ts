import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

// Static export for InfinityFree (no Node.js server). Content, sign-in and uploads are
// handled in the browser by Supabase, so CMS changes appear without re-uploading the site.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default function config(phase: string): NextConfig {
  // Before every production build (local or Vercel, however `next build` is started), refresh the snapshot of the
  // live public content that pages render from on first paint (scripts/snapshot.mjs; keeps the committed file if the
  // database can't be reached). Runs once: build workers load this config again with the env flag set.
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.CM_SNAPSHOT_DONE) {
    process.env.CM_SNAPSHOT_DONE = "1";
    try {
      execFileSync(process.execPath, ["scripts/snapshot.mjs"], { stdio: "inherit", timeout: 60000 });
    } catch {
      console.warn("[snapshot] refresh step failed; using the committed snapshot");
    }
  }
  return nextConfig;
}
