"use client";

import { useEffect, useState } from "react";
import { supa } from "@/lib/cms/client";
import { currentLessons } from "@/lib/format";
import { seedLessons } from "@/lib/cms/seed/content";
import type { LessonDoc } from "@/lib/cms/types";

/** "loading" → checking; "out" → not signed in; "denied" → signed in without teacher access; else every lesson. */
export type Archive = "loading" | "out" | "denied" | LessonDoc[];

let cached: Promise<Archive> | null = null;

export async function loadArchive(): Promise<Archive> {
  const { data: s } = await supa().auth.getSession();
  if (!s.session) return "out";
  const { data, error } = await supa().rpc("cm_lessons_archive");
  if (error) return /teachers|permission|42501/i.test(error.message + (error.code ?? "")) ? "denied" : "denied";
  const list = (data ?? []) as LessonDoc[];
  // nothing saved yet → the starter lessons
  if (!list.length) {
    const { data: has } = await supa().rpc("kh_public_has", { col: "cm.lessons" });
    if (!has) return seedLessons.filter((l) => l.status === "published" || l.status === "archived");
  }
  return list;
}

/**
 * Previous lessons are only for signed-in teachers and admins: the database refuses everyone else
 * (families only ever receive each class's current lesson).
 */
export function useLessonArchive(): Archive {
  const [a, setA] = useState<Archive>("loading");
  useEffect(() => {
    let live = true;
    cached ??= loadArchive().catch(() => "denied" as const);
    cached.then((v) => live && setA(v));
    const { data } = supa().auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") {
        cached = loadArchive().catch(() => "denied" as const);
        cached.then((v) => live && setA(v));
      }
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return a;
}

export { currentLessons };
