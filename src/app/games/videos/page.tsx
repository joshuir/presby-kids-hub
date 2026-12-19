import type { Metadata } from "next";
import { Container } from "@/components/site/Container";
import { PageHero } from "@/components/site/PageHero";
import { VideoLearn } from "@/components/games/VideoLearn";

export const metadata: Metadata = {
  alternates: { canonical: "/games/videos/" },
  title: "Watch & learn",
  description: "Bible videos for children, each with its own quiz: watch the story, answer questions about it and earn XP for your Bible Games mascot.",
};

export default function VideosPage() {
  return (
    <div className="pb-16">
      <PageHero page="videos" eyebrow="Kids Zone" title="Watch & *learn*" intro="Watch a Bible story video, then answer questions about what you saw. Right answers earn XP for your mascot." />
      <div id="watch" className="scroll-mt-28">
        <Container className="pt-6">
          <VideoLearn />
        </Container>
      </div>
    </div>
  );
}
