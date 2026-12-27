import type { Metadata } from "next";
import { Suspense } from "react";
import { ClassPage } from "@/components/pages/ClassPage";
import { HeroLoading } from "@/components/site/PageHero";

export const metadata: Metadata = { title: "Class", description: "This week's lesson, your teachers and every previous lesson." };

export default function Page() {
  return (
    <Suspense fallback={<HeroLoading page="class-view" />}>
      <ClassPage />
    </Suspense>
  );
}
