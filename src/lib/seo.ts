/** The public address of the site (set NEXT_PUBLIC_SITE_URL when a custom domain is added). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://presby-redesign.vercel.app").replace(/\/+$/, "");
export const SITE_NAME = "Presbyterian Children's Ministry";
export const abs = (p: string) => (/^https?:/.test(p) ? p : SITE_URL + (p.startsWith("/") ? p : `/${p}`));

/** Static routes for the sitemap (CMS-driven query pages are added from the starter content). */
export const ROUTES: { path: string; priority: number; freq: "daily" | "weekly" | "monthly" | "yearly" }[] = [
  { path: "/", priority: 1, freq: "weekly" },
  { path: "/about/", priority: 0.8, freq: "monthly" },
  { path: "/classes/", priority: 0.9, freq: "weekly" },
  { path: "/events/", priority: 0.9, freq: "weekly" },
  { path: "/blog/", priority: 0.8, freq: "daily" },
  { path: "/gallery/", priority: 0.7, freq: "weekly" },
  { path: "/gallery/resources/", priority: 0.8, freq: "weekly" },
  { path: "/games/", priority: 0.7, freq: "monthly" },
  { path: "/mascots/", priority: 0.6, freq: "monthly" },
  { path: "/games/videos/", priority: 0.6, freq: "weekly" },
  { path: "/collection/", priority: 0.7, freq: "weekly" },
  { path: "/contact/", priority: 0.8, freq: "yearly" },
  { path: "/safeguarding/", priority: 0.6, freq: "yearly" },
  { path: "/privacy/", priority: 0.3, freq: "yearly" },
  { path: "/cookies/", priority: 0.3, freq: "yearly" },
  { path: "/terms/", priority: 0.3, freq: "yearly" },
  { path: "/accessibility/", priority: 0.3, freq: "yearly" },
];
