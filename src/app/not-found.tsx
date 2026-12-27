import type { Metadata } from "next";
import Link from "next/link";
import { SmallHero } from "@/components/site/PageHero";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <SmallHero page="missing" mascot="fish" pose="surprised" title="We can’t find that *page*" intro="It may have moved, or the link may be old.">
      <Link href="/" className="btn btn-primary">Go to the homepage</Link>
      <Link href="/contact/" className="btn btn-ghost">Tell us about it</Link>
    </SmallHero>
  );
}
