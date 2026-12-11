import { initialChores } from "./chores.ts";
import { start } from "./content.ts";
import { initialMiniGames } from "./miniGames.ts";
import type { GameState } from "./types.ts";

export function initialState(): GameState {
  return {
    moneyCents: 0,
    pantry: { beans: 0, corn: 0, squash: 0 },
    eggs: 0,
    eggProgressMs: 0,
    beds: Array.from({ length: start.bedCount }, () => ({ crop: start.crop, progressMs: 0 })),
    hens: start.hens,
    customerProgressMs: 0,
    stepRemainderMs: 0,
    seasonClock: 0,
    miniGames: initialMiniGames(),
    chores: initialChores(),
    upgrades: {
      bed: 0,
      traffic: 0,
      hens: 0,
      soil: 0,
      nest: 0,
      cellar: 0,
      sign: 0,
      corn: 0,
      sawmill: 0,
      runner: 0,
      squash: 0,
    },
  };
}
