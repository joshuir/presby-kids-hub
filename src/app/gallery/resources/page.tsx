import type { Metadata } from "next";
import { Suspense } from "react";
import { ResourcesPage } from "@/components/pages/ResourcesPage";

export const metadata: Metadata = {
  title: "Resource Vault",
  description: "Programmes, hymnals, lesson materials, flyers, videos and more from the Presbyterian Children's Ministry, Accra — search, filter and download.",
  alternates: { canonical: "/gallery/resources/" },
};

export default function Page() {
  return (
    <Suspense>
      <ResourcesPage />
    </Suspense>
  );
}
