import { expect, test } from "vitest";
import { advance, computeOffline, initialState } from "./index.ts";
import type { GameState } from "./index.ts";

const minuteMs = 60_000;
const hourMs = 3_600_000;

function withCellar(level: number): GameState {
  const state = initialState();
  return { ...state, upgrades: { ...state.upgrades, cellar: level } };
}

function leave(awayMs: number, state: GameState = initialState()) {
  const lastSeenAt = 5_000_000;
  return computeOffline({ state, lastSeenAt, now: lastSeenAt + awayMs });
}

test("fifteen minutes away credits ninety seconds and shows the panel", () => {
  const state = initialState();
  const result = leave(15 * minuteMs, state);
  const played = advance(initialState(), 90);
  expect(result.creditedSeconds).toBe(90);
  expect(result.awaySeconds).toBe(15 * 60);
  expect(result.showPanel).toBe(true);
  expect(result.payout).toBe(played.moneyCents);
  expect(result.state).toEqual(played);
  expect(state).toEqual(initialState());
});

test("one hour away credits six minutes of play", () => {
  const result = leave(hourMs);
  const played = advance(initialState(), 360);
  expect(result.creditedSeconds).toBe(360);
  expect(result.payout).toBe(played.moneyCents - initialState().moneyCents);
  expect(result.state).toEqual(played);
});

test("a day away credits the cellar cap and not the full absence", () => {
  expect(leave(24 * hourMs, withCellar(0)).creditedSeconds).toBe(720);
  expect(leave(24 * hourMs, withCellar(1)).creditedSeconds).toBe(1_080);
  expect(leave(24 * hourMs, withCellar(2)).creditedSeconds).toBe(1_440);
  expect(leave(24 * hourMs, withCellar(3)).creditedSeconds).toBe(1_800);
  const capped = withCellar(3);
  const result = leave(24 * hourMs, capped);
  expect(result.payout).toBe(advance(capped, 1_800).moneyCents - capped.moneyCents);
  expect(result.state).toEqual(advance(capped, 1_800));
});

test("a clock moved backwards credits nothing", () => {
  const state = initialState();
  const result = computeOffline({ state, lastSeenAt: 5_000, now: 4_000 });
  expect(result.awaySeconds).toBe(0);
  expect(result.creditedSeconds).toBe(0);
  expect(result.payout).toBe(0);
  expect(result.showPanel).toBe(false);
  expect(result.state).toBe(state);
});

test("a non-finite clock credits nothing", () => {
  const state = initialState();
  const result = computeOffline({ state, lastSeenAt: Number.NaN, now: 1_000 });
  expect(result.creditedSeconds).toBe(0);
  expect(result.payout).toBe(0);
  expect(result.showPanel).toBe(false);
  expect(result.state).toBe(state);
});

test("under two minutes still credits time and hides the panel", () => {
  const result = leave(119 * 1_000);
  expect(result.showPanel).toBe(false);
  expect(result.creditedSeconds).toBe(11.9);
  expect(result.awaySeconds).toBe(119);
});

test("two minutes away shows the panel", () => {
  const result = leave(120 * 1_000);
  expect(result.showPanel).toBe(true);
  expect(result.creditedSeconds).toBe(12);
});

test("credited time moves the season clock and the full absence does not", () => {
  const state = { ...initialState(), seasonClock: 19 * 60 * 1000 };
  const result = computeOffline({ state, lastSeenAt: 0, now: 10 * 60 * 1000 });
  expect(result.creditedSeconds).toBe(60);
  expect(result.awaySeconds).toBe(10 * 60);
  expect(result.state.seasonClock).toBe(19 * 60 * 1000 + 60_000);
});

test("ten minutes of play matches six hundred one-second steps", () => {
  let stepped = initialState();
  for (let i = 0; i < 600; i++) {
    stepped = advance(stepped, 1);
  }
  expect(stepped).toEqual(advance(initialState(), 600));
});
