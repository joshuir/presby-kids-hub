/**
 * The Children's Service crew: 12 mascots, each with its own folder of pictures in public/presby-mascots/<id>/.
 * `main` is the original illustration; every other picture is rendered from that animal's own 3D model.
 * Made by scripts/presby-mascots (see CLAUDE.md). To add one, add its folder and a line here.
 */
export const CREW = [
  { id: "bear", label: "Bear", emoji: "🐻", color: "#B4622A" },
  { id: "lion", label: "Lion", emoji: "🦁", color: "#F2A93A" },
  { id: "fish", label: "Fish", emoji: "🐠", color: "#F5701C" },
  { id: "crocodile", label: "Crocodile", emoji: "🐊", color: "#5BA62E" },
  { id: "lamb", label: "Lamb", emoji: "🐑", color: "#F3D9C8" },
  { id: "bee", label: "Bee", emoji: "🐝", color: "#FBC41F" },
  { id: "whale", label: "Whale", emoji: "🐳", color: "#1F66C9" },
  { id: "giraffe", label: "Giraffe", emoji: "🦒", color: "#F9C258" },
  { id: "crow", label: "Crow", emoji: "🐦‍⬛", color: "#5A5F72" },
  { id: "kangaroo", label: "Kangaroo", emoji: "🦘", color: "#DD9450" },
  { id: "squirrel", label: "Squirrel", emoji: "🐿️", color: "#C4602A" },
  { id: "butterfly", label: "Butterfly", emoji: "🦋", color: "#F57A1B" },
] as const;
export type CrewId = (typeof CREW)[number]["id"];

export const CREW_POSES = {
  main: "Main picture",
  front: "Front", side: "Side", back: "Back",
  happy: "Happy", excited: "Excited", thinking: "Thinking", surprised: "Surprised",
  walking: "Walking", running: "Running", dancing: "Dancing", jumping: "Jumping", sitting: "Sitting", waving: "Waving",
} as const;
export type CrewPose = keyof typeof CREW_POSES;

/** which mascot, doing what, is on each games badge */
export const BADGE_CREW: Record<string, [CrewId, CrewPose]> = {
  "first-round": ["lamb", "walking"], perfect: ["bee", "happy"], combo5: ["lion", "excited"], combo10: ["kangaroo", "jumping"],
  streak3: ["bear", "waving"], streak7: ["whale", "dancing"], "ot-explorer": ["crocodile", "happy"], "nt-explorer": ["fish", "running"],
  xp500: ["giraffe", "thinking"], xp1500: ["lion", "jumping"], expert: ["crow", "excited"], "all-stories": ["butterfly", "dancing"],
  "unit-champion": ["squirrel", "excited"], "path-finisher": ["kangaroo", "running"],
};

export const crew = (id?: string | null) => CREW.find((c) => c.id === id);
export const isCrew = (id?: string | null): id is CrewId => !!crew(id);
/** a 640×800 picture (2:2.5) with a transparent background */
export const crewSrc = (id: CrewId, pose: CrewPose = "main") => `/presby-mascots/${id}/${id}-${pose}.webp`;
/** a square 256×256 head-and-shoulders picture for round avatars and small tiles */
export const crewAvatar = (id: CrewId) => `/presby-mascots/${id}/${id}-avatar.webp`;
