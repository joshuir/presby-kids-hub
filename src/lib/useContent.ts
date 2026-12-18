"use client";

import { useEffect, useState } from "react";
import { getPublic, sameContent, snapshotOf } from "@/lib/cms/client";
import type { CollectionName, DocFor } from "@/lib/cms/types";

type Col = Exclude<CollectionName, "leaderboard">;

/** Published items of a CMS collection, sorted by `order` when present. null while loading. */
const byOrder = <T,>(d: T[]) => {
  const list = [...d];
  if (list.length && "order" in (list[0] as object)) list.sort((a, b) => Number((a as { order?: number }).order ?? 0) - Number((b as { order?: number }).order ?? 0));
  return list;
};

export function useContent<C extends Col>(col: C): DocFor<C>[] | null {
  // start from the build-time snapshot (same on the server and the client, so no hydration mismatch)
  const [items, setItems] = useState<DocFor<C>[] | null>(() => {
    const snap = snapshotOf(col);
    return snap ? byOrder(snap) : null;
  });
  useEffect(() => {
    let alive = true;
    getPublic(col)
      .then((d) => {
        if (!alive) return;
        const list = byOrder(d);
        setItems((cur) => (sameContent(cur, list) ? cur : list));
      })
      .catch(() => alive && setItems((cur) => cur ?? []));
    return () => {
      alive = false;
    };
  }, [col]);
  return items;
}
