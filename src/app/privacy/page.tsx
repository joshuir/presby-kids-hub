import type { Metadata } from "next";
import { DocPage } from "@/components/pages/DocPage";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy/" }, title: "Privacy" };

export default function Page() {
  return <DocPage kind="privacy" />;
}
