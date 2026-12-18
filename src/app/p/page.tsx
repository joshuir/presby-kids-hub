import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomPage } from "@/components/pages/CustomPage";
import { Loading } from "@/components/site/LoadState";

export const metadata: Metadata = { title: "Page" };

export default function Page() {
  return (
    <Suspense fallback={<Loading page />}>
      <CustomPage />
    </Suspense>
  );
}
