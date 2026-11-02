import type { Metadata } from "next";
import { MovedTo } from "@/components/site/MovedTo";

export const metadata: Metadata = { title: "Resource Vault", robots: { index: false }, alternates: { canonical: "/gallery/resources/" } };

export default function Page() {
  return <MovedTo path="/gallery/resources/" label="the Resource Vault in the Gallery" />;
}
