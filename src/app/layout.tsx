import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/nunito-sans";
import "./globals.css";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteSettingsProvider } from "@/lib/site";
import { BUILD_SETTINGS } from "@/lib/cms/snapshot";
import { PageGate } from "@/components/site/PageGate";
import { PageCurtain } from "@/components/motion/PageCurtain";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { BackToTop } from "@/components/site/BackToTop";
import { MotionDirector } from "@/components/motion/MotionDirector";
import { AnalyticsBoot, CookieConsent } from "@/components/site/Consent";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { seedSettings } from "@/lib/cms/seed/content";
import { cleanSocials } from "@/lib/socials";

const DESC =
  "The children's ministry of Presbyterian Church, Accra — Bible-centred Sunday classes, Bible games and our clothing collection.";

const S = seedSettings[0];
const sameAs = cleanSocials(S.socials).filter((x) => x.external && !/wa\.me|whatsapp/.test(x.url)).map((x) => x.url);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  keywords: ["children's ministry", "Presbyterian Church Accra", "Sunday school Accra", "kids church Ghana", "Bible lessons for children", "children's Bible games"],
  authors: [{ name: SITE_NAME }],
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } : undefined,
  formatDetection: { telephone: false },
  title: {
    default: "Presbyterian Children's Ministry — Helping children know, love and live God's Word",
    template: "%s · Children's Ministry",
  },
  description: DESC,
  applicationName: "Presbyterian Children's Ministry",
  manifest: "/manifest.webmanifest",
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_GB", description: DESC, url: "/", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Presbyterian Children's Ministry — helping children know, love and live God's Word" }] },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

// cream, the page colour: the browser bar / iPhone status-bar area blends into the site (never a dark band)
export const viewport: Viewport = { themeColor: "#FBFAF7" };

const BOOT = `(function(){try{var d=document.documentElement,c=${JSON.stringify({
  level: (BUILD_SETTINGS as { animationLevel?: string }).animationLevel || "full",
  rmm: (BUILD_SETTINGS as { reduceMotionMode?: string }).reduceMotionMode || "full",
  fx3d: (BUILD_SETTINGS as { fx3d?: string }).fx3d !== "no",
})};var l=c.level==="off"?"off":c.level==="reduced"?"reduced":"full";if(l!=="off"&&c.rmm!=="full"&&matchMedia("(prefers-reduced-motion: reduce)").matches)l=c.rmm==="off"?"off":"reduced";d.setAttribute("data-motion",l);if(/Windows/.test(navigator.userAgent)&&!/Firefox/.test(navigator.userAgent))d.setAttribute("data-flags","font");var sd=navigator.connection&&navigator.connection.saveData;d.setAttribute("data-3d",l==="full"&&c.fx3d&&!sd&&!!window.WebGLRenderingContext?"1":"0")}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en-GB"
      suppressHydrationWarning
      // lets Next.js jump (not glide) to the top when a new page opens, so its hero is what you see first
      data-scroll-behavior="smooth"
      // the CMS button style and corners are on the page from the first paint (no restyle once scripts run)
      data-buttons={(BUILD_SETTINGS as { buttonStyle?: string }).buttonStyle || "3d"}
      data-radius={(BUILD_SETTINGS as { themeRadius?: string }).themeRadius || "rounded"}
    >
      <head>
        {/* Decides before the first paint (so nothing swaps afterwards): the motion level, and whether the hero's 3D world
            will run — when it will, the still sticker stays hidden instead of showing and then being replaced. Same rules
            as motionLevel() and HeroWorld, using the CMS settings from the build snapshot. */}
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <link rel="preconnect" href="https://mqmqgjynkocnvfwwhrof.supabase.co" crossOrigin="" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": ["Organization", "Church"],
                  "@id": `${SITE_URL}/#org`,
                  name: SITE_NAME,
                  url: SITE_URL,
                  logo: `${SITE_URL}/brand/logo.png`,
                  image: `${SITE_URL}/og.jpg`,
                  description: DESC,
                  telephone: S.phone,
                  email: S.email,
                  address: { "@type": "PostalAddress", streetAddress: "Ring Road Central", addressLocality: "Accra", addressCountry: "GH" },
                  parentOrganization: { "@type": "Church", name: "Presbyterian Church, Accra" },
                  ...(sameAs.length ? { sameAs } : {}),
                },
                { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, inLanguage: "en-GB", publisher: { "@id": `${SITE_URL}/#org` } },
              ],
            }).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="min-h-dvh bg-cream text-ink antialiased">
        <SiteSettingsProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
            Skip to content
          </a>
          <SiteHeader />
          <main id="main" className="min-h-[70dvh]"><PageGate>{children}</PageGate></main>
          <SiteFooter />
          <CartDrawer />
          <MotionDirector />
          <SmoothScroll />
          <PageCurtain />
          <BackToTop />
          <AnalyticsBoot />
          <CookieConsent />
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
