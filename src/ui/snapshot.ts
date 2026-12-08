import type { GameState } from "../sim/index.ts";

export type GameSnapshot = {
  readonly state: GameState;
  readonly now: number;
};

export function createSnapshot(
  stateRef: { readonly current: GameState },
  now: () => number = Date.now,
): () => GameSnapshot {
  return () => ({ state: stateRef.current, now: now() });
}
