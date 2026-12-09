import { expect, test } from "vitest";
import {
  advance,
  clutchReward,
  computeOffline,
  gapForSeed,
  initialState,
  openMiniGame,
  tapEgg,
  tickMiniGames,
} from "./index.ts";
import type { GameState } from "./index.ts";

function readyHunt(): GameState {
  return tickMiniGames(initialState(), 396_209).state;
}

test("seed 1 waits 396209 ms and lays the pinned clutch", () => {
  const state = initialState();
  expect(state.miniGames).toEqual({
    eggSeed: 1,
    rushSeed: 1,
    offer: { phase: "charging", elapsedMs: 0, gapMs: 396_209, next: "egg_hunt", id: 1 },
  });
  expect(gapForSeed(1)).toBe(396_209);
  const opened = openMiniGame(readyHunt());
  expect(opened.event).toEqual({ kind: "started", id: 1, game: "egg_hunt" });
  if (opened.state.miniGames.offer.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(opened.state.miniGames.offer.spots[0]).toEqual({ id: 0, x: 112, y: 185, appearMs: 0, golden: false });
  expect(opened.state.miniGames.offer.spots[4]).toEqual({
    id: 4,
    x: 436,
    y: 619,
    appearMs: 11_200,
    golden: true,
  });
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
  const early = tickMiniGames(state, 396_208);
  expect(early.state.miniGames.offer).toEqual({
    phase: "charging",
    elapsedMs: 396_208,
    gapMs: 396_209,
    next: "egg_hunt",
    id: 1,
  });
  const ready = tickMiniGames(early.state, 1);
  expect(ready.state.miniGames.offer).toEqual({ phase: "ready", game: "egg_hunt", id: 1, seed: 1 });
  expect(tickMiniGames(ready.state, 50_000).state).toBe(ready.state);
  const opened = openMiniGame(ready.state);
  expect(opened.event).toEqual({ kind: "started", id: 1, game: "egg_hunt" });
  expect(openMiniGame(opened.state)).toEqual({ state: opened.state, event: null });
  expect(openMiniGame(state)).toEqual({ state, event: null });
});

test("a tap collects a visible egg once and ignores the rest", () => {
  const opened = openMiniGame(readyHunt()).state;
  expect(tapEgg(opened, 1)).toBe(opened);
  const once = tapEgg(opened, 0);
  if (once.miniGames.offer.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(once.miniGames.offer.tapped).toEqual([0]);
  expect(tapEgg(once, 0)).toBe(once);
  const shown = tickMiniGames(once, 11_200).state;
  const golden = tapEgg(shown, 4);
  if (golden.miniGames.offer.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(golden.miniGames.offer.tapped).toEqual([0, 4]);
});

test("finishing the hunt pays the clutch once, with one extra egg for the golden tap", () => {
  const opened = openMiniGame(readyHunt()).state;
  const withPlain = tapEgg(opened, 0);
  const shown = tickMiniGames(withPlain, 11_200).state;
  const withGolden = tapEgg(shown, 4);
  const ended = tickMiniGames(withGolden, 8_800);
  expect(ended.event).toEqual({ kind: "ended", id: 1, game: "egg_hunt", eggs: 1, golden: 1, reward: 6 });
  expect(ended.state.eggs).toBe(6);
  expect(ended.state.miniGames).toEqual({
    eggSeed: 2,
    rushSeed: 1,
    offer: { phase: "charging", elapsedMs: 0, gapMs: 312_418, next: "stand_rush", id: 2 },
  });
  expect(tickMiniGames(ended.state, 1_000).state.eggs).toBe(6);
});

test("an untouched hunt still pays the starting clutch", () => {
  const opened = openMiniGame(readyHunt()).state;
  const ended = tickMiniGames(opened, 20_000);
  expect(ended.event).toEqual({ kind: "ended", id: 1, game: "egg_hunt", eggs: 0, golden: 0, reward: 5 });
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
  expect(advance(ready, 600).miniGames).toEqual(ready.miniGames);
  expect(advance(ready, 600).eggs).toBe(advance(initialState(), 600).eggs);
  const away = computeOffline({ state: ready, lastSeenAt: 0, now: 5 * 60 * 60 * 1000 });
  expect(away.state.miniGames).toEqual(ready.miniGames);
  expect(away.state.eggs).toBe(advance(ready, away.creditedSeconds).eggs);
});

test("ticks and taps leave the previous homestead alone", () => {
  const state = initialState();
  const before = { ...state.miniGames };
  tickMiniGames(state, 1_000);
  expect(state.miniGames).toEqual(before);
  const opened = openMiniGame(readyHunt()).state;
  const tappedBefore = opened.miniGames.offer.phase === "hunting" ? [...opened.miniGames.offer.tapped] : [];
  tapEgg(opened, 0);
  if (opened.miniGames.offer.phase !== "hunting") {
    throw new Error("expected a hunt");
  }
  expect(opened.miniGames.offer.tapped).toEqual(tappedBefore);
  expect(tickMiniGames(state, 0).state).toBe(state);
  expect(tickMiniGames(state, Number.NaN).state).toBe(state);
});
