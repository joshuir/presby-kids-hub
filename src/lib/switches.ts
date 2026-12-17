import type { SiteSettingsDoc } from "@/lib/cms/types";

/**
 * Pages and interactive spaces the CMS can switch off (Site settings → Pages & interactive spaces).
 * A page that is off drops out of the menu and footer and its address shows a "resting" note.
 * Interactive spaces are also checked on the server where they write data (comments, reactions,
 * leaderboard) — hiding a button is never the only guard.
 */
export const PAGE_SWITCHES = [
  { key: "pageBlog", label: "Blog", prefix: "/blog" },
  { key: "pageGallery", label: "Gallery", prefix: "/gallery" },
  { key: "pageEvents", label: "Events", prefix: "/events" },
  { key: "pageGames", label: "Bible Games", prefix: "/games" },
  { key: "pageShop", label: "Clothing collection", prefix: "/collection" },
  { key: "pageResources", label: "Resources", prefix: "/gallery/resources" },
] as const;

type S = SiteSettingsDoc & Record<string, unknown>;
const on = (v: unknown) => v !== "no" && v !== false;

/** The switch (if any) that turns this path off. Longest prefix wins (resources lives under gallery). */
export function pageSwitchFor(path: string) {
  const p = path.replace(/\/+$/, "") || "/";
  const hits = PAGE_SWITCHES.filter((x) => p === x.prefix || p.startsWith(x.prefix + "/") || (x.prefix === "/collection" && (p === "/shop" || p.startsWith("/shop/"))));
  return hits.sort((a, b) => b.prefix.length - a.prefix.length)[0];
}
export function pageOn(s: S, path: string) {
  const sw = pageSwitchFor(path);
  if (!sw) return true;
  // resources rest with the gallery too
  if (sw.key === "pageResources" && !on(s.pageGallery)) return on(s.pageResources);
  return on(s[sw.key]);
}

export const allowComments = (s: S) => on(s.allowComments);
export const allowReactions = (s: S) => on(s.allowReactions);
export const allowLeaderboard = (s: S) => on(s.allowLeaderboard);
