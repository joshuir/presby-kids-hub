"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { HeroLoading, PageHero, SmallHero } from "@/components/site/PageHero";
import { ContentBlock } from "@/components/blocks/ContentBlock";
import { useContent } from "@/lib/useContent";
import { useSettings } from "@/lib/site";

/** A page built in the CMS from blocks (CMS → Custom pages). Lives at /p/?s=slug. */
export function CustomPage() {
  const slug = (useSearchParams().get("s") ?? "").toLowerCase();
  const pages = useContent("custompages");
  const blocks = useContent("blocks");
  const s = useSettings();
  const page = pages?.find((p) => p.slug.toLowerCase() === slug);

  useEffect(() => {
    if (!page) return;
    document.title = `${page.title} · ${s.siteName}`;
    if (page.seoDescription) document.querySelector('meta[name="description"]')?.setAttribute("content", page.seoDescription);
  }, [page, s.siteName]);

  if (!pages) return <HeroLoading page="default" />;
  if (!page)
    return (
      <SmallHero page="missing" mascot="fish" pose="surprised" title="We can’t find that *page*" intro="It may have been moved or unpublished.">
        <Link href="/" className="btn btn-primary">Go to the homepage</Link>
      </SmallHero>
    );
  return (
    <div data-custom-page={page.slug}>
      <PageHero page={`p-${page.slug}`} eyebrow={page.eyebrow} title={page.title} intro={page.intro} image={page.heroImage || undefined} crumb={page.title} />
      {page.blocks.map((id) => {
        const b = blocks?.find((x) => x.id === id);
        return b ? <ContentBlock key={id} b={b} /> : null;
      })}
    </div>
  );
}
