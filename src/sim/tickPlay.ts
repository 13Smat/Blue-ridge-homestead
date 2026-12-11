import { tickChores } from "./chores.ts";
import { tickMiniGames } from "./miniGames.ts";
import type { ChoreEvent, GameState, MiniGameEvent } from "./types.ts";

export function tickPlay(
  state: GameState,
  elapsedMs: number,
): { state: GameState; mini: MiniGameEvent | null; chore: ChoreEvent | null } {
  const mini = tickMiniGames(state, elapsedMs);
  const chore = tickChores(mini.state, elapsedMs);
  return { state: chore.state, mini: mini.event, chore: chore.event };
}
