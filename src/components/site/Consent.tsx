"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Cookie, X } from "lucide-react";
import { initAnalytics, onConsentChange, pageView, readConsent, saveConsent, track } from "@/lib/analytics";
import { useCopy, useSettings } from "@/lib/site";
import { cn } from "@/lib/cn";

/** Loads analytics after consent, sends page views on navigation and tracks key clicks. */
/** One consent switch. Kept outside the banner so it isn't re-created (and re-mounted, losing focus) on every render. */
function Toggle({ on, set, label, help, locked }: { on: boolean; set?: (v: boolean) => void; label: string; help: string; locked?: boolean }) {
  return (
    <label className={cn("flex items-start justify-between gap-4 rounded-2xl border border-ink/10 p-4", locked ? "bg-paper" : "cursor-pointer bg-white")}>
      <span>
        <span className="block font-bold">{label}</span>
        <span className="block text-sm leading-6 text-ink/60">{help}</span>
      </span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={on} disabled={locked} onChange={(e) => set?.(e.target.checked)} aria-label={label} data-consent={label.split(" ")[0].toLowerCase()} />
        <span className="h-7 w-12 rounded-full bg-ink/20 transition peer-checked:bg-blueBrand-600 peer-disabled:opacity-60 peer-focus-visible:ring-4 peer-focus-visible:ring-blueBrand-500/30" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function AnalyticsBoot() {
  const s = useSettings();
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    initAnalytics({ gaId: s.gaId, gtmId: s.gtmId });
  }, [s.gaId, s.gtmId]);
  // Search Console "HTML tag" verification code from the CMS
  useEffect(() => {
    const code = (s.gscVerification || "").replace(/.*content="([^"]+)".*/, "$1").trim();
    if (!/^[\w-]{10,100}$/.test(code) || document.querySelector('meta[name="google-site-verification"]')) return;
    const m = document.createElement("meta");
    m.name = "google-site-verification";
    m.content = code;
    document.head.appendChild(m);
  }, [s.gscVerification]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return; // the first view is sent when the tag loads
    }
    pageView(path + location.search);
  }, [path]);
  // contact taps, social clicks, outbound links and donation links — one listener for the whole site
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a") as HTMLAnchorElement | null;
      if (!a || !a.href) return;
      const h = a.href;
      const label = (a.getAttribute("aria-label") || a.textContent || "").trim().slice(0, 80);
      if (h.startsWith("tel:")) track("contact_call", { link_text: label });
      else if (h.startsWith("mailto:")) track("contact_email", { link_text: label });
      else if (/wa\.me|whatsapp\.com/.test(h)) track("contact_whatsapp", { link_text: label });
      else if (a.dataset.social) track("social_click", { network: a.dataset.social });
      if (/donat|give|offering|tithe/i.test(h + " " + label)) track("donation_click", { link_url: h, link_text: label });
      else if (/^https?:/.test(h) && new URL(h).host !== location.host) track("click", { outbound: true, link_url: h, link_text: label });
    };
    document.addEventListener("click", on, { capture: true });
    return () => document.removeEventListener("click", on, { capture: true });
  }, []);
  return null;
}

/** Cookie banner with Accept / Reject / Customise, and a settings dialog reopened from the footer. */
export function CookieConsent() {
  const t = useCopy();
  const path = usePathname();
  const [open, setOpen] = useState<"" | "banner" | "custom">("");
  const [a, setA] = useState(false);
  const [m, setM] = useState(false);
  const dlg = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = readConsent();
    if (!c && !path.startsWith("/admin")) {
      const id = window.setTimeout(() => setOpen("banner"), 700);
      return () => window.clearTimeout(id);
    }
  }, [path]);
  useEffect(() => {
    const show = () => {
      const c = readConsent();
      setA(!!c?.analytics);
      setM(!!c?.marketing);
      setOpen("custom");
    };
    window.addEventListener("cm-open-cookies", show);
    const off = onConsentChange(() => setOpen(""));
    return () => {
      window.removeEventListener("cm-open-cookies", show);
      off();
    };
  }, []);
  useEffect(() => {
    if (open === "custom") dlg.current?.querySelector<HTMLElement>("input, button")?.focus();
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && open === "custom" && setOpen(readConsent() ? "" : "banner");
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  if (!open) return null;
  const choose = (analytics: boolean, marketing: boolean) => saveConsent({ analytics, marketing });

  if (open === "custom") {
    return (
      <div className="fixed inset-0 z-[90] grid place-items-end bg-ink/40 p-3 backdrop-blur-sm sm:place-items-center" role="dialog" aria-modal="true" aria-labelledby="ck-title" data-testid="cookie-dialog">
        <div ref={dlg} className="w-full max-w-lg rounded-[1.8rem] bg-cream p-6 shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <h2 id="ck-title" className="font-display text-2xl font-extrabold">{t("cookies.customTitle")}</h2>
            <button type="button" onClick={() => setOpen(readConsent() ? "" : "banner")} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/5"><X className="h-5 w-5" /></button>
          </div>
          <p className="mt-2 text-sm leading-6 text-ink/65">{t("cookies.customIntro")} <a href="/cookies/" className="font-bold text-blueBrand-700 underline decoration-2 underline-offset-2">{t("cookies.policyLink")}</a></p>
          <div className="mt-5 grid gap-3">
            <Toggle on locked label="Necessary" help={t("cookies.necessary")} />
            <Toggle on={a} set={setA} label="Analytics" help={t("cookies.analytics")} />
            <Toggle on={m} set={setM} label="Marketing" help={t("cookies.marketing")} />
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={() => choose(a, m)} className="btn btn-primary" data-testid="cookie-save">{t("cookies.save")}</button>
            <button type="button" onClick={() => choose(true, true)} className="btn btn-ghost">{t("cookies.accept")}</button>
            <button type="button" onClick={() => choose(false, false)} className="btn btn-ghost">{t("cookies.reject")}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-3xl rounded-[1.6rem] border border-ink/10 bg-white p-5 shadow-[0_24px_60px_-20px_rgba(11,21,48,.45)] sm:inset-x-6 sm:p-6" role="region" aria-label="Cookie choices" data-testid="cookie-banner">
      <div className="flex items-start gap-4">
        <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sun-soft text-[#9A6400] sm:grid"><Cookie className="h-6 w-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-extrabold">{t("cookies.title")}</h2>
          <p className="mt-1 text-sm leading-6 text-ink/70">{t("cookies.text")} <a href="/cookies/" className="font-bold text-blueBrand-700 underline decoration-2 underline-offset-2">{t("cookies.policyLink")}</a></p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => choose(true, true)} className="btn btn-primary !py-2.5" data-testid="cookie-accept">{t("cookies.accept")}</button>
            <button type="button" onClick={() => choose(false, false)} className="btn btn-dark !py-2.5" data-testid="cookie-reject">{t("cookies.reject")}</button>
            <button type="button" onClick={() => { const c = readConsent(); setA(!!c?.analytics); setM(!!c?.marketing); setOpen("custom"); }} className="btn btn-ghost !py-2.5" data-testid="cookie-customise">{t("cookies.customise")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
