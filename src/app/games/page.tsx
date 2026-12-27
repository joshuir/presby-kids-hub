import type { Metadata } from "next";
import { Container } from "@/components/site/Container";
import { PageHero } from "@/components/site/PageHero";
import { BibleQuest } from "@/components/games/BibleQuest";
import { PageLayout } from "@/components/site/PageLayout";
import Link from "next/link";
import { PresbyAvatar } from "@/components/mascots/PresbyMascot";
import { ArrowRight, PlayCircle } from "lucide-react";

export const metadata: Metadata = {
  alternates: { canonical: "/games/" },
  title: "Bible Games",
  description: "Climb the Bible path: story units with four levels each, streaks, badges, a leaderboard and a mascot who cheers you on.",
};

export default function GamesPage() {
  return (
    <div className="pb-10">
      <PageLayout
        page="games"
        sections={{
          hero: <PageHero page="games" eyebrow="Kids Zone" title="Bible *Games*" intro="Pick a mascot, follow the path through Bible stories from Genesis to Acts, and unlock harder levels as you go. Earn XP, badges and keep your streak alive!" />,
          game: (
            <div id="play" className="scroll-mt-28">
              <Container className="pt-4">
                <Link href="/games/videos/" className="card mb-6 flex min-h-16 items-center gap-4 p-4 transition hover:-translate-y-0.5 sm:p-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#FFE8E1] text-[#C2410C]"><PlayCircle size={26} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-extrabold">Watch &amp; learn</span>
                    <span className="block text-sm text-ink/60">Bible videos with a quiz about each one — right answers earn XP here too.</span>
                  </span>
                  <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
                </Link>
                <Link href="/mascots/" className="card mb-6 flex min-h-16 items-center gap-4 p-4 transition hover:-translate-y-0.5 sm:p-5">
                  <span className="flex shrink-0 -space-x-4" aria-hidden="true">{(["lion", "lamb", "whale"] as const).map((m) => <PresbyAvatar key={m} id={m} size={48} className={`ring-2 ring-white ${m === "whale" ? "max-[359px]:hidden" : ""}`} />)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-extrabold">Our mascots</span>
                    <span className="block text-sm text-ink/60">Meet all twelve and choose yours.</span>
                  </span>
                  <ArrowRight size={20} className="shrink-0" aria-hidden="true" />
                </Link>
                <BibleQuest />
              </Container>
            </div>
          ),
        }}
      />
    </div>
  );
}
