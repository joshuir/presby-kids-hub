"use client";

import { Player } from "@remotion/player";
import { useMemo } from "react";
import { VerseComposition } from "./VerseComposition";

/** The memory-verse video in a Remotion player (loaded only when a visitor asks for it). */
export default function VersePlayer({ verse, reference, title }: { verse: string; reference: string; title: string }) {
  const colors = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const v = (k: string, d: string) => css.getPropertyValue(k).trim() || d;
    return { primary: v("--color-blueBrand-600", "#2563EB"), sun: v("--color-sun", "#FFC53D"), coral: v("--color-coral", "#FF7A59"), mint: v("--color-mint", "#22C55E"), ink: v("--color-ink", "#0B1530") };
  }, []);
  const words = verse.split(/\s+/).length;
  const duration = Math.min(30 * 22, 24 + words * 12 + 120);
  return (
    <Player
      component={VerseComposition}
      inputProps={{ verse, reference, title, colors }}
      durationInFrames={duration}
      compositionWidth={1080}
      compositionHeight={1080}
      fps={30}
      controls
      autoPlay
      loop
      clickToPlay
      acknowledgeRemotionLicense
      style={{ width: "100%", aspectRatio: "1 / 1", borderRadius: 24, overflow: "hidden" }}
    />
  );
}
