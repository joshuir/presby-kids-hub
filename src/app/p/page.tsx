import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomPage } from "@/components/pages/CustomPage";
import { HeroLoading } from "@/components/site/PageHero";

export const metadata: Metadata = { title: "Page" };

export default function Page() {
  return (
    <Suspense fallback={<HeroLoading page="default" />}>
      <CustomPage />
    </Suspense>
  );
}
