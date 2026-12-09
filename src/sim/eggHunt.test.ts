import { expect, test } from "vitest";
import { advance, clutchReward, computeOffline, gapForSeed, initialState, openEggHunt, tapEgg, tickEggHunt } from "./index.ts";
import type { GameState } from "./index.ts";

function readyHunt(): GameState {
  return tickEggHunt(initialState(), 396_209).state;
}

test("seed 1 waits 396209 ms and lays the pinned clutch", () => {
  const state = initialState();
  expect(state.eggHunt).toEqual({ phase: "charging", elapsedMs: 0, gapMs: 396_209, seed: 1 });
  expect(gapForSeed(1)).toBe(396_209);
  const opened = openEggHunt(readyHunt());
  expect(opened.event).toEqual({ kind: "started", id: 1 });
  if (opened.state.eggHunt.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(opened.state.eggHunt.spots[0]).toEqual({ id: 0, x: 112, y: 185, appearMs: 0, golden: false });
  expect(opened.state.eggHunt.spots[4]).toEqual({ id: 4, x: 436, y: 619, appearMs: 11_200, golden: true });
});

test("the first twenty seeds wait between 5 and 8 minutes", () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const gap = gapForSeed(seed);
    expect(gap).toBeGreaterThanOrEqual(300_000);
    expect(gap).toBeLessThanOrEqual(480_000);
  }
});

test("the clutch prompt waits until it is opened", () => {
  const state = initialState();
  const early = tickEggHunt(state, 396_208);
  expect(early.state.eggHunt).toEqual({ phase: "charging", elapsedMs: 396_208, gapMs: 396_209, seed: 1 });
  const ready = tickEggHunt(early.state, 1);
  expect(ready.state.eggHunt).toEqual({ phase: "ready", seed: 1 });
  expect(tickEggHunt(ready.state, 50_000).state).toBe(ready.state);
  const opened = openEggHunt(ready.state);
  expect(opened.event).toEqual({ kind: "started", id: 1 });
  expect(openEggHunt(opened.state)).toEqual({ state: opened.state, event: null });
  expect(openEggHunt(state)).toEqual({ state, event: null });
});

test("a tap collects a visible egg once and ignores the rest", () => {
  const opened = openEggHunt(readyHunt()).state;
  expect(tapEgg(opened, 1)).toBe(opened);
  const once = tapEgg(opened, 0);
  if (once.eggHunt.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(once.eggHunt.tapped).toEqual([0]);
  expect(tapEgg(once, 0)).toBe(once);
  const shown = tickEggHunt(once, 11_200).state;
  const golden = tapEgg(shown, 4);
  if (golden.eggHunt.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(golden.eggHunt.tapped).toEqual([0, 4]);
});

test("finishing the hunt pays the clutch once, with one extra egg for the golden tap", () => {
  const opened = openEggHunt(readyHunt()).state;
  const withPlain = tapEgg(opened, 0);
  const shown = tickEggHunt(withPlain, 11_200).state;
  const withGolden = tapEgg(shown, 4);
  const ended = tickEggHunt(withGolden, 8_800);
  expect(ended.event).toEqual({ kind: "ended", id: 1, eggs: 1, golden: 1, reward: 6 });
  expect(ended.state.eggs).toBe(6);
  expect(ended.state.eggHunt).toEqual({ phase: "charging", elapsedMs: 0, gapMs: 312_418, seed: 2 });
  expect(tickEggHunt(ended.state, 1_000).state.eggs).toBe(6);
});

test("an untouched hunt still pays the starting clutch", () => {
  const opened = openEggHunt(readyHunt()).state;
  const ended = tickEggHunt(opened, 20_000);
  expect(ended.event).toEqual({ kind: "ended", id: 1, eggs: 0, golden: 0, reward: 5 });
  expect(ended.state.eggs).toBe(5);
});

test("the clutch matches two and a half minutes of the current egg rate", () => {
  const start = initialState();
  expect(clutchReward(start)).toBe(5);
  expect(clutchReward({ ...start, upgrades: { ...start.upgrades, nest: 1 } })).toBe(6);
  expect(clutchReward({ ...start, hens: 0 })).toBe(1);
});

test("offline time and the production clock do not grant or dismiss the clutch", () => {
  const ready = readyHunt();
  expect(advance(ready, 600).eggHunt).toEqual(ready.eggHunt);
  expect(advance(ready, 600).eggs).toBe(advance(initialState(), 600).eggs);
  const away = computeOffline({ state: ready, lastSeenAt: 0, now: 5 * 60 * 60 * 1000 });
  expect(away.state.eggHunt).toEqual(ready.eggHunt);
  expect(away.state.eggs).toBe(advance(ready, away.creditedSeconds).eggs);
});

test("ticks and taps leave the previous homestead alone", () => {
  const state = initialState();
  const before = { ...state.eggHunt };
  tickEggHunt(state, 1_000);
  expect(state.eggHunt).toEqual(before);
  const opened = openEggHunt(readyHunt()).state;
  const tappedBefore = opened.eggHunt.phase === "hunting" ? [...opened.eggHunt.tapped] : [];
  tapEgg(opened, 0);
  if (opened.eggHunt.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(opened.eggHunt.tapped).toEqual(tappedBefore);
  expect(tickEggHunt(state, 0).state).toBe(state);
  expect(tickEggHunt(state, Number.NaN).state).toBe(state);
});
