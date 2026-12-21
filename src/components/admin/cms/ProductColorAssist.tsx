"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Palette, Plus, Sparkles, Wand2 } from "lucide-react";
import type { Colorway, ProductDoc } from "@/lib/cms/types";
import { colourFamily, dominantColours, hexToRgb, type FoundColour } from "@/lib/colour";
import { aiProductColours, type AiColours } from "@/lib/cms/client";
import { cn } from "@/lib/cn";

type Patch = Partial<ProductDoc>;

const ink = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#0B1530" : "#FFFFFF";
};

/** The main photo the colours are read from: the base front photo, else the first variant photo, else the gallery. */
const mainPhoto = (p: Partial<ProductDoc>) => p.frontImage || p.colorways?.find((c) => c.frontImage)?.frontImage || p.photos?.[0] || "";

/**
 * CMS helper for a product: reads the colours of its photos as soon as one is uploaded (in the browser, no AI),
 * can ask Claude for named colours and a category (server function, suggestions only), sets availability /
 * sale price, and shows how the card's label will read.
 */
export function ProductColorAssist({ product, onChange }: { product: Partial<ProductDoc>; onChange: (patch: Patch) => void }) {
  const photo = mainPhoto(product);
  const [found, setFound] = useState<FoundColour[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ai, setAi] = useState<AiColours | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState("");
  const last = useRef("");
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const detect = async (url: string, save: boolean) => {
    setBusy(true);
    setErr("");
    try {
      const f = await dominantColours(url);
      setFound(f);
      if (save) changeRef.current({ detectedColors: f.map((x) => x.family) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // runs by itself when a new photo is uploaded or swapped
  useEffect(() => {
    if (!photo || photo === last.current) return;
    const first = !last.current;
    last.current = photo;
    // on opening an existing product, read silently; after an upload, save the detected colours on the item too
    void detect(photo, !first);
  }, [photo]);

  // a variant photo with no colour set yet: take its colour from the photo
  const fillVariants = async () => {
    const list = [...(product.colorways ?? [])];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c.frontImage) continue;
      try {
        const [top] = await dominantColours(c.frontImage, 3);
        if (top) list[i] = { ...c, hex: top.hex, name: c.name?.trim() ? c.name : top.family };
      } catch {
        /* keep it as it is */
      }
    }
    onChange({ colorways: list });
  };

  const addVariant = (name: string, hex: string, printHex?: string | null) => {
    const cw: Colorway = { name, hex, printHex: printHex || ink(hex) };
    const list = product.colorways ?? [];
    if (list.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    onChange({ colorways: [...list, cw] });
  };

  const askAi = async () => {
    setAiBusy(true);
    setAiErr("");
    try {
      setAi(await aiProductColours(photo));
    } catch (e) {
      setAiErr((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  };

  const av = product.availability ?? "available";
  const price = Number(product.price) || 0;
  const was = Number(product.compareAtPrice) || 0;
  const pct = was > price && price > 0 ? Math.round((1 - price / was) * 100) : 0;
  const setAv = (v: "available" | "sale" | "sold") => {
    const patch: Patch = { availability: v };
    // going on sale with no original price yet: today's price becomes the original, 20% off as a starting point
    if (v === "sale" && !(was > price) && price > 0) Object.assign(patch, { compareAtPrice: price, price: Math.round(price * 0.8) });
    // leaving the sale: back to the original price
    if (v === "available" && av === "sale" && was > price) Object.assign(patch, { price: was, compareAtPrice: 0 });
    onChange(patch);
  };
  const label = av === "sold" ? "Sold" : pct ? product.promoLabel?.trim() || `−${pct}%` : product.promoLabel?.trim() || product.badge || "";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800"><Palette className="h-4 w-4" aria-hidden /> Availability</div>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Availability">
          {(["available", "sale", "sold"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={av === v} onClick={() => setAv(v)} className={cn("h-10 rounded-xl px-4 text-sm font-semibold ring-1", av === v ? (v === "sale" ? "bg-[#C2410C] text-white ring-[#C2410C]" : v === "sold" ? "bg-slate-800 text-white ring-slate-800" : "bg-blueBrand-600 text-white ring-blueBrand-600") : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50")}>
              {v === "available" ? "Available" : v === "sale" ? "On sale" : "Sold"}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {av === "sold"
            ? "Shows a Sold ribbon and can't be ordered (stock numbers are kept for when it's back)."
            : av === "sale"
              ? was > price
                ? `Customers pay ${price} instead of ${was} (${pct}% off). Change "Price" for the sale price and "Was price" for the original.`
                : 'Set "Price" to the sale price and "Was price" to the original price.'
              : "Normal price. Pick On sale to show a was-price and a sale label."}
          {label ? <> · Card label: <span className={cn("ml-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase text-white", av === "sold" ? "bg-slate-700" : pct ? "bg-[#C2410C]" : "bg-slate-900")}>{label}</span></> : null}
        </p>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800"><Wand2 className="h-4 w-4" aria-hidden /> Colours found in the photo</div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" disabled={!photo || busy} onClick={() => void detect(photo, true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50 disabled:opacity-50">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Wand2 className="h-4 w-4" aria-hidden />} Detect again
            </button>
            {product.colorways?.some((c) => c.frontImage) ? (
              <button type="button" onClick={() => void fillVariants()} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50">Set variant colours from their photos</button>
            ) : null}
            <button type="button" disabled={!photo || aiBusy} onClick={() => void askAi()} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-50">
              {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />} Ask AI
            </button>
          </div>
        </div>
        {!photo ? <p className="text-sm text-slate-500">Upload a product photo (Base photo — front, a variant photo or a gallery photo) and its colours are read automatically.</p> : null}
        {err ? <p role="alert" className="text-sm text-rose-700">{err}</p> : null}
        {found?.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Detected colours">
            {found.map((f) => (
              <li key={f.hex} className="flex items-center gap-2 rounded-xl bg-slate-50 py-1.5 pl-1.5 pr-2 ring-1 ring-slate-200">
                <span className="h-8 w-8 rounded-lg ring-1 ring-black/10" style={{ background: f.hex }} aria-hidden />
                <span className="text-sm"><b>{f.family}</b> <span className="text-slate-500">{Math.round(f.share * 100)}% · {f.hex}</span></span>
                <button type="button" onClick={() => addVariant(f.family, f.hex)} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-blue-700 hover:bg-blue-100" aria-label={`Add ${f.family} as a colour variant`}><Plus className="h-3.5 w-3.5" aria-hidden /> Variant</button>
              </li>
            ))}
          </ul>
        ) : null}
        {product.detectedColors?.length ? <p className="mt-2 text-xs text-slate-500">Saved colour tags (used by the shop’s colour filter and search): {product.detectedColors.join(", ")}</p> : null}
        {aiErr ? <p role="alert" className="mt-2 text-sm text-rose-700">{aiErr}</p> : null}
        {ai ? (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">AI suggestion ({ai.confidence} confidence) — nothing is saved until you choose</div>
            <ul className="flex flex-wrap gap-2">
              {ai.colours.map((c) => (
                <li key={c.hex + c.name} className="flex items-center gap-2 rounded-xl bg-white py-1.5 pl-1.5 pr-2 ring-1 ring-slate-200">
                  <span className="h-8 w-8 rounded-lg ring-1 ring-black/10" style={{ background: c.hex }} aria-hidden />
                  <span className="text-sm"><b>{c.name}</b> <span className="text-slate-500">{c.family ?? colourFamily(c.hex)}</span></span>
                  <button type="button" onClick={() => addVariant(c.name, c.hex, ai.printColour)} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-blue-700 hover:bg-blue-100" aria-label={`Add ${c.name} as a colour variant`}><Plus className="h-3.5 w-3.5" aria-hidden /> Variant</button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => onChange({ detectedColors: Array.from(new Set(ai.colours.map((c) => c.family ?? colourFamily(c.hex)))) })} className="h-9 rounded-lg px-3 text-sm font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50">Use as colour tags</button>
              {ai.category && ai.category !== product.category ? (
                <button type="button" onClick={() => onChange({ category: ai.category as ProductDoc["category"] })} className="h-9 rounded-lg px-3 text-sm font-semibold text-blue-700 ring-1 ring-slate-200 hover:bg-blue-50">Set category to “{ai.category}”</button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
