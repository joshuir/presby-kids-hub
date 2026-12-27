import { createRoot } from "react-dom/client";
import { Mascot3D, type Mood3D } from "@/components/three/mascot/Mascot3D";
import { FINE, type Kind } from "@/components/three/mascot/palette";

Math.random = () => 0.999; // no blink while the picture is taken
const kind = new URLSearchParams(location.hash.slice(1)).get("kind") as Kind;
const [, c, a] = Object.keys(FINE).find((k) => k.startsWith(`${kind}#`))!.split("#");
const moods: Mood3D[] = ["idle", "happy", "wave", "think", "sad"];
createRoot(document.getElementById("r")!).render(
  <div>{moods.map((m) => <span key={m} data-mood={m}><Mascot3D kind={kind} color={`#${c}`} accent={`#${a}`} mood={m} size={320} interactive settings={{ motion: "calm", quality: "low" }} fallback={null} /></span>)}</div>,
);
