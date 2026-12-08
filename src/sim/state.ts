import { start } from "./content.ts";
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
  };
}
