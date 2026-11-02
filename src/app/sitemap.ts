import type { MetadataRoute } from "next";
import { ROUTES, abs } from "@/lib/seo";
import { seedCustomPages } from "@/lib/cms/seed";
import { seedClasses } from "@/lib/cms/seed/content";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...ROUTES.map((r) => ({ url: abs(r.path), lastModified: now, changeFrequency: r.freq, priority: r.priority })),
    ...seedClasses.map((c) => ({ url: abs(`/classes/view/?c=${encodeURIComponent(c.id)}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...seedCustomPages.filter((p) => p.status === "published").map((p) => ({ url: abs(`/p/?s=${encodeURIComponent(p.slug)}`), lastModified: now, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
