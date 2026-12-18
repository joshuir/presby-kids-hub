import type { Metadata } from "next";
import { ClassesPage } from "@/components/pages/ClassesPage";

export const metadata: Metadata = {
  alternates: { canonical: "/classes/" },
  title: "Classes",
  description: "Beginners, Primary, Juniors and Seniors — age-based Sunday classes, each with its own weekly Bible lesson.",
};

export default function Page() {
  return <ClassesPage />;
}
