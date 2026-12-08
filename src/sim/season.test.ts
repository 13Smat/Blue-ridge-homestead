import { expect, test } from "vitest";
import { advance, initialState, isRushActive, rushActive, season } from "./index.ts";
import type { GameState } from "./index.ts";

function stateWith(patch: Partial<GameState>): GameState {
  return { ...initialState(), ...patch };
}

const rushWindow: readonly (readonly [number, boolean])[] = [
  [0, false],
  [season.rushStartMs - 1, false],
  [season.rushStartMs, true],
  [season.rushEndMs - 1, true],
  [season.rushEndMs, false],
  [season.dayMs, false],
  [season.dayMs + season.rushStartMs, true],
];

test.each(rushWindow)("homestead time %s ms is leaf-peeper rush: %s", (seasonMs, active) => {
  expect(rushActive(seasonMs)).toBe(active);
  expect(isRushActive(stateWith({ seasonClock: seasonMs }))).toBe(active);
});

test("one second moves the season clock by 1000ms", () => {
  expect(advance(initialState(), 1).seasonClock).toBe(1_000);
});

test("a partial second leaves the season clock until the second completes", () => {
  const partial = advance(initialState(), 0.4);
  expect(partial.seasonClock).toBe(0);
  expect(advance(partial, 0.6)).toEqual(advance(initialState(), 1));
});

test("a clock does not move when advance is given no time", () => {
  const state = stateWith({ seasonClock: season.rushStartMs });
  expect(advance(state, 0)).toEqual(state);
  expect(advance(state, -1)).toEqual(state);
  expect(advance(state, Number.NaN)).toEqual(state);
  expect(advance(state, Number.POSITIVE_INFINITY)).toEqual(state);
});

function quiet(seasonClock: number): GameState {
  return stateWith({
    seasonClock,
    hens: 0,
    beds: [],
    customerProgressMs: 0,
  });
}

test("the second before the rush gains one second of customers and then the rush is on", () => {
  const next = advance(quiet(season.rushStartMs - 1_000), 1);
  expect(next.seasonClock).toBe(season.rushStartMs);
  expect(isRushActive(next)).toBe(true);
  expect(next.customerProgressMs).toBe(1_000);
});

test("the first rush second gains two seconds of customers", () => {
  expect(advance(quiet(season.rushStartMs), 1).customerProgressMs).toBe(2_000);
});

test("the last rush second gains two seconds of customers and lands when the rush is over", () => {
  const next = advance(quiet(season.rushEndMs - 1_000), 1);
  expect(next.customerProgressMs).toBe(2_000);
  expect(next.seasonClock).toBe(season.rushEndMs);
  expect(isRushActive(next)).toBe(false);
});

test("the first second after the rush gains one second of customers", () => {
  expect(advance(quiet(season.rushEndMs), 1).customerProgressMs).toBe(1_000);
});

function beanStand(seasonClock: number, beans: number, traffic = 0): GameState {
  return stateWith({
    seasonClock,
    hens: 0,
    beds: [],
    customerProgressMs: 0,
    pantry: { beans, corn: 0, squash: 0 },
    upgrades: { ...initialState().upgrades, sign: 0, traffic, runner: 0 },
  });
}

test("six quiet seconds sell one basket of beans", () => {
  expect(advance(beanStand(0, 4), 6).moneyCents).toBe(200);
});

test("six rush seconds sell two baskets of beans", () => {
  expect(advance(beanStand(season.rushStartMs, 8), 6).moneyCents).toBe(400);
});

test("six seconds after the rush sell one basket of beans", () => {
  expect(advance(beanStand(season.rushEndMs, 4), 6).moneyCents).toBe(200);
});

test("crossing the end of the rush rates each second on its own", () => {
  const next = advance(beanStand(season.rushEndMs - 3_000, 4), 6);
  expect(next.moneyCents).toBe(200);
  expect(next.customerProgressMs).toBe(3_000);
  expect(next.seasonClock).toBe(season.rushEndMs + 3_000);
});

test("rush doubles the customers that parkway traffic already brought", () => {
  expect(advance(beanStand(season.rushStartMs, 4, 1), 5).moneyCents).toBe(400);
});
