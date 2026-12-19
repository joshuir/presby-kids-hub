"use client";

import { cn } from "@/lib/cn";

/** An admin's picture: an uploaded photo, an emoji on a colour ("emoji:🦁|#2563EB"), or their initials. */
export function AdminAvatar({ name, avatar, size = 36, className }: { name: string; avatar?: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size };
  const em = avatar?.startsWith("emoji:") ? avatar.slice(6).split("|") : null;
  if (em) {
    return <span className={cn("grid shrink-0 place-items-center rounded-full", className)} style={{ ...style, background: em[1] || "#2563EB", fontSize: size * 0.55 }} aria-hidden="true">{em[0]}</span>;
  }
  if (avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={avatar} alt="" className={cn("shrink-0 rounded-full object-cover", className)} style={style} />;
  }
  const ini = name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
  return <span className={cn("grid shrink-0 place-items-center rounded-full bg-slate-900 font-bold text-white", className)} style={{ ...style, fontSize: size * 0.36 }} aria-hidden="true">{ini}</span>;
}
