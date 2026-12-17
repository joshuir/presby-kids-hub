"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSettings } from "@/lib/site";
import { pageOn, pageSwitchFor } from "@/lib/switches";
import { Container } from "./Container";

/** Shows a friendly note instead of a page that's switched off in the CMS (Pages & interactive spaces). */
export function PageGate({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const s = useSettings();
  if (path.startsWith("/admin") || pageOn(s, path)) return <>{children}</>;
  const sw = pageSwitchFor(path);
  return (
    <Container className="grid min-h-[60dvh] place-items-center py-24 text-center">
      <div>
        <p className="eyebrow mx-auto bg-sun-soft text-[#9A6400]">Resting for now</p>
        <h1 className="mt-4 font-display text-4xl font-extrabold sm:text-5xl">{sw?.label ?? "This page"} is taking a little break</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-ink/65">It will be back soon. In the meantime there’s plenty more to explore.</p>
        <Link href="/" className="btn btn-primary mt-8">Back to the home page</Link>
      </div>
    </Container>
  );
}
