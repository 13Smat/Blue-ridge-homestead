import { expect, test } from "vitest";
import {
  advance,
  computeOffline,
  customersForSeed,
  initialState,
  openMiniGame,
  serveCustomer,
  standRush,
  tickMiniGames,
  unlockedGoods,
} from "./index.ts";
import type { GameState, StandGood } from "./index.ts";

function readyRush(): GameState {
  const ended = tickMiniGames(openMiniGame(tickMiniGames(initialState(), 396_209).state).state, 20_000).state;
  return tickMiniGames(ended, 312_418).state;
}

function rushOf(state: GameState) {
  const offer = state.miniGames.offer;
  if (offer.phase !== "rushing") {
    throw new Error("expected a rush");
  }
  return offer;
}

test("the hunt and the rush alternate and never sit ready together", () => {
  const eggReady = tickMiniGames(initialState(), 396_209).state;
  expect(eggReady.miniGames.offer).toEqual({ phase: "ready", game: "egg_hunt", id: 1, seed: 1 });
  expect(tickMiniGames(eggReady, 500_000).state).toBe(eggReady);
  const afterHunt = tickMiniGames(openMiniGame(eggReady).state, 20_000).state;
  expect(afterHunt.miniGames.offer).toMatchObject({ phase: "charging", next: "stand_rush", id: 2, gapMs: 312_418 });
  const rushReady = tickMiniGames(afterHunt, 312_418).state;
  expect(rushReady.miniGames.offer).toEqual({ phase: "ready", game: "stand_rush", id: 2, seed: 1 });
  expect(tickMiniGames(rushReady, 500_000).state).toBe(rushReady);
  const afterRush = tickMiniGames(openMiniGame(rushReady).state, 20_000).state;
  expect(afterRush.miniGames.offer).toMatchObject({ phase: "charging", next: "egg_hunt", id: 3 });
  expect(afterRush.miniGames.rushSeed).toBe(2);
});

test("a wrong crate sends that car off and a matching crate pays", () => {
  const opened = openMiniGame(readyRush()).state;
  const first = rushOf(opened).customers[0];
  expect(first?.want).toBe("beans");
  const missed = serveCustomer(opened, "eggs");
  expect(rushOf(missed).missed).toEqual([0]);
  expect(rushOf(missed).streak).toBe(0);
  expect(serveCustomer(missed, "beans")).toBe(missed);
  const next = tickMiniGames(missed, 3_500).state;
  const served = serveCustomer(next, "beans");
  expect(rushOf(served).served).toEqual([1]);
  expect(rushOf(served).streak).toBe(1);
  const ended = tickMiniGames(served, 20_000);
  expect(ended.event).toEqual({ kind: "ended", id: 2, game: "stand_rush", served: 1, streak: 1, reward: 548 });
  expect(ended.state.moneyCents).toBe(548);
  expect(ended.state.miniGames.offer).toMatchObject({ phase: "charging", next: "egg_hunt" });
});

test("a perfect rush pays two and a half minutes of stand income plus a small streak bonus", () => {
  let state = openMiniGame(readyRush()).state;
  for (let i = 0; i < standRush.customerCount; i += 1) {
    const want = rushOf(state).customers[i]?.want;
    if (want === undefined) {
      throw new Error("missing customer");
    }
    state = serveCustomer(state, want);
    if (i < standRush.customerCount - 1) {
      state = tickMiniGames(state, standRush.arriveEveryMs).state;
    }
  }
  const ended = tickMiniGames(state, standRush.durationMs);
  expect(ended.event).toEqual({ kind: "ended", id: 2, game: "stand_rush", served: 5, streak: 5, reward: 3_014 });
  expect(ended.state.moneyCents).toBe(3_014);
});

test("an ignored rush pays nothing and still hands the clock back", () => {
  const ended = tickMiniGames(openMiniGame(readyRush()).state, 20_000);
  expect(ended.event).toEqual({ kind: "ended", id: 2, game: "stand_rush", served: 0, streak: 0, reward: 0 });
  expect(ended.state.moneyCents).toBe(0);
});

test("locked crops stay off the order pad", () => {
  const locked = customersForSeed(1, unlockedGoods(initialState()));
  expect(locked.map((customer) => customer.want)).toEqual(["beans", "beans", "beans", "eggs", "beans"]);
  const cornState = { ...initialState(), upgrades: { ...initialState().upgrades, corn: 1 } };
  const seen = new Set<StandGood>();
  for (let seed = 1; seed <= 40; seed += 1) {
    for (const customer of customersForSeed(seed, unlockedGoods(cornState))) {
      seen.add(customer.want);
    }
  }
  expect([...seen].sort()).toEqual(["beans", "corn", "eggs"]);
  const both = { ...initialState(), upgrades: { ...initialState().upgrades, corn: 1, squash: 1 } };
  const pad = new Set<StandGood>();
  for (let seed = 1; seed <= 40; seed += 1) {
    for (const customer of customersForSeed(seed, unlockedGoods(both))) {
      pad.add(customer.want);
    }
  }
  expect([...pad].sort()).toEqual(["beans", "corn", "eggs", "squash"]);
  const opened = openMiniGame(readyRush()).state;
  expect(serveCustomer(opened, "corn")).toBe(opened);
  expect(serveCustomer(opened, "squash")).toBe(opened);
});

test("offline time does not advance a rush that is waiting", () => {
  const ready = readyRush();
  expect(advance(ready, 600).miniGames).toEqual(ready.miniGames);
  const away = computeOffline({ state: ready, lastSeenAt: 0, now: 5 * 60 * 60 * 1000 });
  expect(away.state.miniGames).toEqual(ready.miniGames);
  expect(away.state.moneyCents).toBe(advance(ready, away.creditedSeconds).moneyCents);
});
