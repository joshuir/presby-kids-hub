"use client";

import { SocialBadge } from "@/components/site/Social";
import { useSettings } from "@/lib/site";
import { cleanSocials } from "@/lib/socials";
import { cn } from "@/lib/cn";

/** Every social account as one clean, clickable card: the platform's real logo, its name and the account. */
export function Socials({ className }: { className?: string }) {
  const s = useSettings();
  const list = cleanSocials(s.socials);
  if (!list.length) return null;
  return (
    <ul data-reveal className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", className)} aria-label="Social media" data-socials>
      {list.map(({ network, key, handle, url, external }, i) => (
        <li key={key + i} data-stagger>
          <a
            href={url}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            data-social={key}
            aria-label={`${network}${handle ? ` — ${handle}` : ""}${external ? " (opens in a new tab)" : ""}`}
            className="group flex h-full items-center gap-4 rounded-2xl border border-ink/10 bg-white p-4 transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[0_14px_30px_-18px_rgba(15,23,42,.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blueBrand-500"
          >
            <SocialBadge network={key} size={48} className="transition duration-300 group-hover:scale-105" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold leading-tight">{network}</span>
              {handle ? <span className="mt-0.5 block text-sm leading-snug text-ink/60 [overflow-wrap:anywhere]">{handle}</span> : null}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
