"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CREW } from "@/lib/presbyMascots";
import { Container } from "@/components/site/Container";
import { SectionHeading } from "@/components/ui/Reveal";
import { useCopy } from "@/lib/site";
import { PresbyMascot } from "./PresbyMascot";

/** Homepage: all twelve mascots standing together, each a link to its own pictures. */
export function CrewLineup() {
  const t = useCopy();
  return (
    <Container className="mt-24">
      <SectionHeading eyebrow={t("home.mascots.eyebrow")} title={t("home.mascots.title")} intro={t("home.mascots.intro")} tone="sun" />
      <div className="mt-8 rounded-[2rem] bg-sky-soft px-3 pb-6 pt-8 sm:px-8 sm:pb-8">
        <ul className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-6 lg:gap-y-8" data-crew-lineup>
          {CREW.map((c) => (
            <li key={c.id} className="min-w-0">
              <Link href={`/mascots/?m=${c.id}`} className="group/crew grid grid-cols-[minmax(0,1fr)] justify-items-center gap-2 rounded-2xl">
                <PresbyMascot id={c.id} size={190} alt="" className="!h-auto !w-full max-w-[152px] origin-bottom transition-transform duration-300 ease-out group-hover/crew:-translate-y-2 group-hover/crew:scale-105 group-active/crew:scale-95" />
                <span className="inline-flex min-h-9 max-w-full items-center rounded-full bg-white px-2.5 text-[13px] font-extrabold min-[360px]:px-3 min-[360px]:text-sm shadow-sm transition-colors group-hover/crew:bg-blueBrand-600 group-hover/crew:text-white sm:px-4">{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Link href="/mascots/" className="btn btn-primary mt-6">{t("home.mascots.button")} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
    </Container>
  );
}
