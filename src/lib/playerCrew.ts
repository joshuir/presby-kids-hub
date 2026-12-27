import { crew, isCrew, type CrewId } from "@/lib/presbyMascots";

const PLAYER = "cm_player_v1";
const CHOICE = "cm_crew";

/** The Children's Service mascot chosen on this device (in the games' profile, or on the mascots page before playing). */
export function playerCrew(): CrewId | undefined {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER) ?? "null") as { crew?: string } | null;
    const c = p ? p.crew : localStorage.getItem(CHOICE);
    return isCrew(c) ? c : undefined;
  } catch {
    return undefined;
  }
}
export function setPlayerCrew(id: CrewId) {
  try {
    localStorage.setItem(CHOICE, id);
    const p = JSON.parse(localStorage.getItem(PLAYER) ?? "null");
    if (p) localStorage.setItem(PLAYER, JSON.stringify({ ...p, crew: id, mascotEmoji: crew(id)!.emoji, mascotColor: crew(id)!.color }));
  } catch {
    /* private mode: the choice just isn't kept */
  }
}
