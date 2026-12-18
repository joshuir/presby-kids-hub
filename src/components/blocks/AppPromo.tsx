"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Container } from "@/components/site/Container";
import { Eyebrow } from "@/components/ui/Reveal";
import { useCopy, useSettings } from "@/lib/site";
import { PhoneMockup } from "./PhoneMockup";

export function AppPromo() {
  const s = useSettings();
  const t = useCopy();
  const [qr, setQr] = useState("");
  useEffect(() => {
    const url = s.googlePlayUrl || (typeof location !== "undefined" ? location.origin : "");
    QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: "#0B1530", light: "#FFFFFF" } }).then(setQr).catch(() => {});
  }, [s.googlePlayUrl]);
  if (s.showApp === "no") return null;
  return (
    <Container className="mt-24">
      <div data-no-drift className="safe-clip relative overflow-hidden rounded-[2rem] bg-ink p-6 text-white sm:p-12">
        {/* soft glow drawn as a gradient, never a blur filter: iPhone Safari paints filtered blobs as solid squares inside rounded boxes */}
        <div aria-hidden className="pointer-events-none absolute -left-24 -bottom-24 h-96 w-96 bg-[radial-gradient(closest-side,rgb(37_99_235/0.45),transparent)]" />
        <div className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <Eyebrow tone="white">{t("app.eyebrow")}</Eyebrow>
            <h2 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl text-balance">{s.appTitle}</h2>
            <p className="mt-3 max-w-md text-white/70">{s.appText}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {s.googlePlayUrl ? <a href={s.googlePlayUrl} target="_blank" rel="noopener noreferrer" className="btn bg-white text-ink">{t("app.googleButton")}</a> : null}
              {s.appStoreUrl ? <a href={s.appStoreUrl} target="_blank" rel="noopener noreferrer" className="btn bg-white/10 text-white ring-1 ring-white/20">{t("app.appleButton")}</a> : null}
            </div>
            {qr ? (
              <div className="mt-6 hidden items-center gap-4 sm:flex">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR code to download the app" width={96} height={96} className="rounded-xl bg-white p-1.5" />
                <div className="text-sm">
                  <div className="font-bold">{t("app.qrTitle")}</div>
                  <div className="text-white/60">{t("app.qrText")}</div>
                </div>
              </div>
            ) : null}
          </div>
          <div data-reveal="right" className="min-w-0"><PhoneMockup tone="dark" /></div>
        </div>
      </div>
    </Container>
  );
}
