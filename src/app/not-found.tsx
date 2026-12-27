import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/site/Container";
import { PresbyMascot } from "@/components/mascots/PresbyMascot";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <Container className="grid min-h-[80svh] content-center justify-items-center py-28 text-center">
      <PresbyMascot id="fish" pose="surprised" size={260} alt="" move="bob" eager />
      <h1 className="mt-6 font-display text-4xl font-extrabold sm:text-5xl">We can’t find that page</h1>
      <p className="mt-3 max-w-md text-lg text-ink/65">It may have moved, or the link may be old.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Go to the homepage</Link>
        <Link href="/contact/" className="btn btn-ghost">Tell us about it</Link>
      </div>
    </Container>
  );
}
