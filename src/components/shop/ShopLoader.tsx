"use client";

import { useCallback, useEffect, useState } from "react";
import { getPublic } from "@/lib/cms/client";
import type { ProductDoc } from "@/lib/cms/types";
import { CollectionShowcase } from "./CollectionShowcase";
import { LoadError, Loading } from "@/components/site/LoadState";
import { PageHero } from "@/components/site/PageHero";
import { PageLayout } from "@/components/site/PageLayout";
import { ShopGrid } from "./ShopGrid";

export function ShopLoader() {
  const [products, setProducts] = useState<ProductDoc[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const all = await getPublic("products");
      setProducts(all.filter((p) => p.colorways?.length).sort((a, b) => a.order - b.order));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads products after mount (static export)
    load();
  }, [load]);

  const ticker = ["New drops", "Accra", ...(products ?? []).map((p) => p.name)].join(" • ").toUpperCase();
  // the hero shows straight away; only the products wait for the data (or show the error with a retry)
  const body = err ? (
    <div className="mx-auto max-w-3xl px-4 pb-16"><LoadError message={`Couldn’t load the collection. ${err}`} retry={load} /></div>
  ) : !products ? (
    <div className="min-h-[50dvh]"><Loading label="Loading the collection…" /></div>
  ) : (
    <>
      <CollectionShowcase products={products} ticker={ticker} />
      <ShopGrid products={products} />
    </>
  );

  return (
    <div className="-mt-[76px] bg-[#EEEDE8] pt-[76px]" style={{ "--hero-next": "#EEEDE8" } as React.CSSProperties}>
      <PageLayout
        page="collection"
        sections={{
          hero: <PageHero page="collection" compactArt eyebrow="Kids Zone · Clothing" title="Wear your *faith*" intro="Choose your colour and size, then request yours." />,
          shop: body,
        }}
      />
    </div>
  );
}
