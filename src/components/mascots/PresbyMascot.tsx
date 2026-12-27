"use client";

import { crew, crewAvatar, crewSrc, type CrewId, type CrewPose } from "@/lib/presbyMascots";
import { cn } from "@/lib/cn";

/**
 * One of the 12 Children's Service mascots, anywhere on the site: <PresbyMascot id="lion" pose="waving" size={160} />.
 * `size` is the height. `move` adds a gentle idle (off when the site's motion is off). Leave `alt` empty next to its name.
 */
export function PresbyMascot({ id, pose = "main", size = 160, alt, move, eager, className }: { id: CrewId; pose?: CrewPose; size?: number; alt?: string; move?: "bob" | "hop"; eager?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={crewSrc(id, pose)}
      alt={alt ?? crew(id)?.label ?? ""}
      width={Math.round(size * 0.8)}
      height={size}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cn("select-none object-contain", move === "bob" && "crew-bob", move === "hop" && "crew-hop", className)}
      style={{ height: size, width: "auto", aspectRatio: "4 / 5" }}
    />
  );
}

/** Head-and-shoulders picture in a circle, for profiles, comments and leaderboards. */
export function PresbyAvatar({ id, size = 44, alt = "", className }: { id: CrewId; size?: number; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={crewAvatar(id)} alt={alt} width={size} height={size} loading="lazy" decoding="async" draggable={false} className={cn("shrink-0 select-none rounded-full object-cover", className)} style={{ width: size, height: size, background: `color-mix(in srgb, ${crew(id)?.color} 28%, white)` }} />
  );
}
