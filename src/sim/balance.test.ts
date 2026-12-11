import { expect, test } from "vitest";
import {
  advance,
  bestUnlockedCrop,
  buy,
  costCents,
  cropIds,
  incomeCentsPerMinute,
  initialState,
  pantry,
  setBedCrop,
} from "./index.ts";
import { runCasual } from "./playtestSession.ts";
import type { GameState, UpgradeId } from "./index.ts";

const candidates = [
  "bed",
  "corn",
  "squash",
  "soil",
  "hens",
  "nest",
  "traffic",
  "sign",
  "cellar",
  "sawmill",
  "runner",
] as const satisfies readonly UpgradeId[];

const preference: Partial<Record<UpgradeId, number>> = {
  bed: 1.2,
  corn: 2.5,
  squash: 2.5,
  sawmill: 3,
  runner: 3,
  cellar: 0.3,
};

function greedyBuy(state: GameState): GameState {
  const stored = cropIds.reduce((total, id) => total + state.pantry[id], 0);
  const standBusy = stored > 0.8 * pantry.cap;
  let bestId: UpgradeId | undefined;
  let bestScore = 0;
  for (const id of candidates) {
    if (!buy(state, id).ok) {
      continue;
    }
    let weight = preference[id] ?? 1;
    if (standBusy && (id === "traffic" || id === "sign")) {
      weight *= 2;
    }
    const score = weight / costCents(id, state.upgrades[id]);
    if (score > bestScore) {
      bestId = id;
      bestScore = score;
    }
  }
  if (bestId === undefined) {
    return state;
  }
  const chosen = buy(state, bestId);
  return chosen.ok ? chosen.state : state;
}

test("a greedy buyer grabs a first upgrade within 75s and the sawmill between 25 and 35 minutes", () => {
  let state = initialState();
  let firstSec: number | undefined;
  let sawmillSec: number | undefined;
  const log: string[] = [];
  for (let sec = 0; sec < 35 * 60; sec += 1) {
    state = advance(state, 1);
    const crop = bestUnlockedCrop(state);
    for (let bed = 0; bed < state.beds.length; bed += 1) {
      state = setBedCrop(state, bed, crop);
    }
    if (sec % 3 !== 0) {
      continue;
    }
    const next = greedyBuy(state);
    if (next === state) {
      continue;
    }
    const second = sec + 1;
    const bought = candidates.find((id) => next.upgrades[id] > state.upgrades[id]);
    log.push(`${second} ${bought ?? "unknown"}`);
    if (firstSec === undefined) {
      firstSec = second;
    }
    if (state.upgrades.sawmill < 1 && next.upgrades.sawmill >= 1) {
      sawmillSec = second;
    }
    state = next;
  }
  const trace = log.join(", ");
  expect(firstSec, `first purchase at ${String(firstSec)}s (${trace})`).toBeLessThanOrEqual(75);
  expect(sawmillSec, `sawmill at ${String(sawmillSec)}s (${trace})`).toBeGreaterThanOrEqual(25 * 60);
  expect(sawmillSec, `sawmill at ${String(sawmillSec)}s (${trace})`).toBeLessThanOrEqual(35 * 60);
});

test("an eager player who clears every chore and mini game stays under twice a quiet player", () => {
  const quiet = runCasual(30 * 60, "none");
  const every = runCasual(30 * 60, "all");
  expect(every.choresDone).toBeGreaterThan(0);
  expect(quiet.choresDone).toBe(0);
  expect(every.state.moneyCents).toBeLessThan(quiet.state.moneyCents * 2);
  expect(incomeCentsPerMinute(every.state)).toBeLessThan(incomeCentsPerMinute(quiet.state) * 2);
});
