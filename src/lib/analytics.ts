"use client";

/**
 * Analytics with consent first.
 *  - Nothing from Google loads until the visitor accepts analytics (or marketing) cookies.
 *  - Google Consent Mode v2 defaults are "denied"; choices update it.
 *  - GA4 and/or Google Tag Manager IDs come from the CMS (Site settings → SEO & analytics).
 *  - `track()` sends conversion events (registrations, messages, downloads, orders…) once allowed.
 */

export type Consent = { v: 1; necessary: true; analytics: boolean; marketing: boolean; ts: string };
const KEY = "cm-consent";
const EVT = "cm-consent-change";

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; __cmGA?: string; __cmGTM?: string };

export function readConsent(): Consent | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return v && v.v === 1 ? (v as Consent) : null;
  } catch {
    return null;
  }
}

export function saveConsent(c: { analytics: boolean; marketing: boolean }) {
  const v: Consent = { v: 1, necessary: true, analytics: !!c.analytics, marketing: !!c.marketing, ts: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
    // a first-party cookie so the choice is also visible to server-side tools; 6 months
    document.cookie = `cm_consent=${v.analytics ? "a" : ""}${v.marketing ? "m" : ""}${!v.analytics && !v.marketing ? "n" : ""}; Max-Age=${60 * 60 * 24 * 182}; Path=/; SameSite=Lax; Secure`;
  } catch {}
  window.dispatchEvent(new CustomEvent(EVT, { detail: v }));
  applyConsent(v);
  // reloading the cookies after a withdrawal is the only reliable way to stop scripts already running
  return v;
}

export const onConsentChange = (fn: (c: Consent) => void) => {
  const h = (e: Event) => fn((e as CustomEvent<Consent>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
};

export const openCookieSettings = () => window.dispatchEvent(new Event("cm-open-cookies"));

// gtag must push the real `arguments` object
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._args: unknown[]) {
  const w = window as W;
  w.dataLayer = w.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  (w.dataLayer as unknown[]).push(arguments);
}

let ids: { ga?: string; gtm?: string } = {};
const GA_RE = /^G-[A-Z0-9]{4,15}$/;
const GTM_RE = /^GTM-[A-Z0-9]{4,12}$/;

/** Called once on load with the CMS settings; sets consent defaults and loads tags if already allowed. */
export function initAnalytics(cfg: { gaId?: string; gtmId?: string }) {
  if (typeof window === "undefined") return;
  const w = window as W;
  ids = {
    ga: GA_RE.test((cfg.gaId || process.env.NEXT_PUBLIC_GA_ID || "").trim()) ? (cfg.gaId || process.env.NEXT_PUBLIC_GA_ID || "").trim() : undefined,
    gtm: GTM_RE.test((cfg.gtmId || process.env.NEXT_PUBLIC_GTM_ID || "").trim()) ? (cfg.gtmId || process.env.NEXT_PUBLIC_GTM_ID || "").trim() : undefined,
  };
  if (!w.gtag) {
    w.gtag = gtag;
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied", functionality_storage: "granted", security_storage: "granted", wait_for_update: 500 });
    gtag("set", "ads_data_redaction", true);
  }
  const c = readConsent();
  if (c) applyConsent(c);
}

function load(src: string, id: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function applyConsent(c: Consent) {
  const w = window as W;
  if (!w.gtag) return;
  w.gtag("consent", "update", {
    analytics_storage: c.analytics ? "granted" : "denied",
    ad_storage: c.marketing ? "granted" : "denied",
    ad_user_data: c.marketing ? "granted" : "denied",
    ad_personalization: c.marketing ? "granted" : "denied",
  });
  if (!c.analytics && !c.marketing) return;
  if (ids.ga && w.__cmGA !== ids.ga) {
    w.__cmGA = ids.ga;
    load(`https://www.googletagmanager.com/gtag/js?id=${ids.ga}`, "cm-ga");
    w.gtag("js", new Date());
    // page views are sent by the router listener (single-page navigation)
    w.gtag("config", ids.ga, { send_page_view: false, anonymize_ip: true, allow_google_signals: c.marketing, allow_ad_personalization_signals: c.marketing });
    pageView(location.pathname + location.search);
  }
  if (ids.gtm && w.__cmGTM !== ids.gtm) {
    w.__cmGTM = ids.gtm;
    (w.dataLayer as unknown[]).push({ "gtm.start": Date.now(), event: "gtm.js" });
    load(`https://www.googletagmanager.com/gtm.js?id=${ids.gtm}`, "cm-gtm");
  }
}

const allowed = () => !!readConsent()?.analytics || !!readConsent()?.marketing;

export function pageView(path: string) {
  const w = window as W;
  if (!allowed() || !w.gtag) return;
  w.gtag("event", "page_view", { page_path: path, page_location: location.origin + path, page_title: document.title });
}

/** Conversion / engagement event (dropped silently when the visitor hasn't allowed analytics). */
export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (typeof window === "undefined" || !allowed()) return;
  const w = window as W;
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));
  w.gtag?.("event", event, clean);
  if (ids.gtm) (w.dataLayer as unknown[]).push({ event, ...clean });
}
