import type { Metadata } from "next";
import { Container } from "@/components/site/Container";
import { PageHero } from "@/components/site/PageHero";
import { MascotViewer } from "@/components/mascots/MascotViewer";

export const metadata: Metadata = {
  alternates: { canonical: "/mascots/" },
  title: "Our Mascots",
  description: "Meet the 12 Children's Service mascots: bear, lion, fish, crocodile, lamb, bee, whale, giraffe, crow, kangaroo, squirrel and butterfly. Choose one to play the Bible games with.",
};

export default function MascotsPage() {
  return (
    <div className="pb-16">
      <PageHero page="mascots" eyebrow="Kids Zone" title="Our *mascots*" intro="Twelve friends in our Children's Service kit. Pick one, see it jump, dance and think, then take it into the Bible games." />
      <Container className="pt-6">
        <MascotViewer />
      </Container>
    </div>
  );
}
