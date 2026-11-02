"use client";

import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export type VerseProps = { verse: string; reference: string; title: string; colors: { primary: string; sun: string; coral: string; mint: string; ink: string } };

/** A short, kid-friendly memory-verse video: the words pop in one at a time, then "say it together". */
export function VerseComposition({ verse, reference, title, colors }: VerseProps) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const words = verse.replace(/^["“]|["”]$/g, "").split(/\s+/).filter(Boolean);
  const start = 24;
  const per = Math.max(6, Math.min(14, Math.floor((durationInFrames - start - 90) / Math.max(1, words.length))));
  const allIn = start + words.length * per;
  const outro = spring({ frame: frame - allIn - 20, fps, config: { damping: 12 } });
  const titleIn = spring({ frame, fps, config: { damping: 14 } });
  const bob = Math.sin(frame / 14) * 6;
  const confetti = Array.from({ length: 16 }, (_, i) => i);

  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 20%, #ffffff 0%, #EAF1FF 45%, ${colors.primary}22 100%)`, fontFamily: "Bricolage Grotesque Variable, Poppins, system-ui, sans-serif", color: colors.ink }}>
      {confetti.map((i) => {
        const x = (i * 137) % 100;
        const y = interpolate(frame, [0, durationInFrames], [-10 - (i % 5) * 12, 110], { extrapolateRight: "clamp" });
        const c = [colors.sun, colors.coral, colors.mint, colors.primary][i % 4];
        return <div key={i} style={{ position: "absolute", left: `${x}%`, top: `${(y + i * 9) % 120 - 10}%`, width: 18, height: 18, borderRadius: i % 2 ? 9 : 4, background: c, opacity: 0.55, transform: `rotate(${frame * (i % 3 ? 3 : -2)}deg)` }} />;
      })}
      <div style={{ position: "absolute", top: 70, left: 0, right: 0, textAlign: "center", transform: `translateY(${(1 - titleIn) * -40}px)`, opacity: titleIn }}>
        <span style={{ background: colors.ink, color: "#fff", borderRadius: 999, padding: "14px 30px", fontSize: 34, fontWeight: 800, letterSpacing: 2 }}>MEMORY VERSE</span>
        <div style={{ marginTop: 22, fontSize: 36, fontWeight: 700, opacity: 0.6 }}>{title}</div>
      </div>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "220px 90px 200px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 22px", fontSize: words.length > 14 ? 64 : 84, fontWeight: 800, lineHeight: 1.08, textAlign: "center" }}>
          {words.map((w, i) => {
            const s = spring({ frame: frame - start - i * per, fps, config: { damping: 11, stiffness: 140 } });
            const hl = i === words.length - 1 || /god|jesus|lord|love/i.test(w);
            return <span key={i} style={{ display: "inline-block", transform: `translateY(${(1 - s) * 60}px) scale(${0.6 + s * 0.4})`, opacity: s, color: hl ? colors.primary : colors.ink }}>{w}</span>;
          })}
        </div>
        <div style={{ marginTop: 40, fontSize: 46, fontWeight: 800, color: colors.coral, opacity: interpolate(frame, [allIn, allIn + 15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>{reference}</div>
      </AbsoluteFill>
      <div style={{ position: "absolute", bottom: 80, left: 0, right: 0, textAlign: "center", transform: `scale(${0.5 + outro * 0.5}) translateY(${bob}px)`, opacity: outro }}>
        <span style={{ background: colors.sun, borderRadius: 999, padding: "18px 40px", fontSize: 44, fontWeight: 800, boxShadow: "0 18px 40px -18px rgba(11,21,48,.45)" }}>Say it together! 🎉</span>
      </div>
    </AbsoluteFill>
  );
}
