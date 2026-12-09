import { initialState } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";

const gardenAt = 3_500;
const standAt = 7_000;
const rushAt = 11_000;
const rushClock = 21 * 60 * 1000;

export function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

export function stateAt(elapsedMs: number): GameState {
  const base = initialState();
  if (elapsedMs < gardenAt) {
    return { ...base, beds: [], hens: 0, eggs: 0 };
  }
  const garden: GameState = {
    ...base,
    beds: [
      { crop: "beans", progressMs: 12_000 },
      { crop: "beans", progressMs: 18_000 },
    ],
    hens: 2,
  };
  if (elapsedMs < standAt) return garden;
  const stocked: GameState = {
    ...garden,
    eggs: 6,
    pantry: { beans: 4, corn: 0, squash: 0 },
  };
  if (elapsedMs < rushAt) return stocked;
  return { ...stocked, seasonClock: rushClock, hens: 4 };
}

export function playReel(replace: (state: GameState) => void): () => void {
  const started = performance.now();
  let frame = 0;
  const tick = (now: number) => {
    replace(stateAt(now - started));
    frame = requestAnimationFrame(tick);
  };
  replace(stateAt(0));
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
