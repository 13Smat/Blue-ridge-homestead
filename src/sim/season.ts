import { season } from "./content.ts";
import type { GameState } from "./types.ts";

export function rushActive(seasonMs: number): boolean {
  const t = ((seasonMs % season.dayMs) + season.dayMs) % season.dayMs;
  return t >= season.rushStartMs && t < season.rushEndMs;
}

export function isRushActive(state: GameState): boolean {
  return rushActive(state.seasonClock);
}
