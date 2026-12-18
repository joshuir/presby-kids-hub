import snapshotFile from "./snapshot.json";
import { SEEDS } from "./seed";
import { seedSettings } from "./seed/content";
import { isLive, type CollectionName, type DocFor, type SiteSettingsDoc } from "./types";

type ContentCol = Exclude<CollectionName, "leaderboard">;

/**
 * The live public content as it was when the site was built (scripts/snapshot.mjs, run before every build).
 * Pages render from it straight away — on the server and on first paint — so nothing swaps from starter text to
 * live text, or reorders, when the database answers. The live fetch still runs and only re-renders on a real change.
 */
export function snapshotOf<C extends ContentCol>(col: C): DocFor<C>[] | null {
  const file = snapshotFile as { collections?: Record<string, unknown[]>; starter?: string[] };
  const v = file.collections?.[col];
  if (Array.isArray(v) && v.length) return v as DocFor<C>[];
  // nothing saved in the CMS yet: the site shows its built-in starter content, so render that straight away too
  if (file.starter?.includes(col)) {
    const seed = (SEEDS[col] ?? []) as Array<{ status?: "draft" | "published" | "scheduled" | "archived"; publishAt?: string }>;
    // same visibility rule as starter() in client.ts (posts keep their archive)
    const live = seed.filter((d) => d.status === undefined || isLive(d as never) || (col === "posts" && d.status === "archived"));
    return live.length ? (live as unknown as DocFor<C>[]) : null;
  }
  return null;
}

/** Same content? (avoids re-rendering — and restarting animations — when the live data matches what is on screen) */
export function sameContent(a: unknown, b: unknown) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

const SNAP = snapshotOf("settings")?.find((x) => x.id === "site");
/** What pages render with before the database answers: the live settings as of the last build. */
export const BUILD_SETTINGS: SiteSettingsDoc = SNAP ? { ...seedSettings[0], ...SNAP } : seedSettings[0];
