import type { Metadata } from "next";
import { DocPage } from "@/components/pages/DocPage";

export const metadata: Metadata = {
  alternates: { canonical: "/terms/" }, title: "Terms" };

export default function Page() {
  return <DocPage kind="terms" />;
}
