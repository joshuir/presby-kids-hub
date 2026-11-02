import type { Metadata } from "next";
import { DocPage } from "@/components/pages/DocPage";

export const metadata: Metadata = {
  title: "Cookie policy",
  description: "The cookies the Presbyterian Children's Ministry website uses, why, and how to change your choices.",
  alternates: { canonical: "/cookies/" },
};

export default function Page() {
  return <DocPage kind="cookies" />;
}
