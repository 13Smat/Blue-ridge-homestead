import { expect, test } from "vitest";
import { bestUnlockedCrop, buy, costCents, initialState, setBedCrop, upgrades } from "./index.ts";
import type { GameState, UpgradeId } from "./index.ts";

const dollars = {
  bed: [10, 20, 40, 80, 160],
  traffic: [20, 32, 51, 82, 131, 210, 336, 537],
  hens: [25, 40, 64, 102, 164, 262],
  soil: [30, 50, 82, 135, 222, 367],
  nest: [45, 81, 146, 262, 472],
  cellar: [60, 120, 240],
  sign: [70, 140, 280, 560],
  corn: [75],
  sawmill: [150],
  runner: [120],
  squash: [320],
} as const satisfies Record<UpgradeId, readonly number[]>;

const upgradeIds = [
  "bed",
  "traffic",
  "hens",
  "soil",
  "nest",
  "cellar",
  "sign",
  "corn",
  "sawmill",
  "runner",
  "squash",
] as const satisfies readonly UpgradeId[];

test("upgrade costs follow the published dollar ladders", () => {
  expect(Object.keys(upgrades)).toEqual([...upgradeIds]);
  for (const id of upgradeIds) {
    expect(upgrades[id].ladder).toHaveLength(dollars[id].length);
    for (const [level, dollar] of dollars[id].entries()) {
      expect(costCents(id, level)).toBe(dollar * 100);
      expect(upgrades[id].ladder[level]).toBe(dollar * 100);
    }
  }
});

test("a new game owns every upgrade at level 0", () => {
  expect(initialState().upgrades).toEqual({
    bed: 0,
    traffic: 0,
    hens: 0,
    soil: 0,
    nest: 0,
    cellar: 0,
    sign: 0,
    corn: 0,
    sawmill: 0,
    runner: 0,
    squash: 0,
  });
  expect(Object.keys(initialState().upgrades)).toEqual([...upgradeIds]);
});

function stateWith(
  patch: Partial<Omit<GameState, "upgrades">> & { upgrades?: Partial<GameState["upgrades"]> } = {},
): GameState {
  const state = initialState();
  return {
    ...state,
    ...patch,
    upgrades: { ...state.upgrades, ...patch.upgrades },
  };
}

test("buy rejects an unaffordable bed and keeps the same state", () => {
  const state = initialState();
  const result = buy(state, "bed");
  expect(result).toEqual({ ok: false, reason: "unaffordable", state });
  expect(result.state).toBe(state);
});

test("buy rejects a maxed bed and keeps the same state", () => {
  const atLevel = stateWith({ moneyCents: 1_000_000, upgrades: { bed: 5 } });
  const levelResult = buy(atLevel, "bed");
  expect(levelResult).toEqual({ ok: false, reason: "maxed", state: atLevel });
  expect(levelResult.state).toBe(atLevel);

  const broke = stateWith({ upgrades: { bed: 5 } });
  expect(buy(broke, "bed")).toEqual({ ok: false, reason: "maxed", state: broke });

  const full = stateWith({
    moneyCents: 1_000_000,
    beds: Array.from({ length: 6 }, () => ({ crop: "beans" as const, progressMs: 0 })),
  });
  const fullResult = buy(full, "bed");
  expect(fullResult).toEqual({ ok: false, reason: "maxed", state: full });
  expect(fullResult.state).toBe(full);
});

test("buy rejects runner and squash before the sawmill, even with money", () => {
  const state = stateWith({ moneyCents: 1_000_000 });
  const runner = buy(state, "runner");
  const squash = buy(state, "squash");
  expect(runner).toEqual({ ok: false, reason: "locked", state });
  expect(squash).toEqual({ ok: false, reason: "locked", state });
  expect(runner.state).toBe(state);
  expect(squash.state).toBe(state);
  const broke = initialState();
  expect(buy(broke, "runner")).toEqual({ ok: false, reason: "locked", state: broke });

  const alreadyMaxed = stateWith({ moneyCents: 1_000_000, upgrades: { runner: 1 } });
  expect(buy(alreadyMaxed, "runner")).toEqual({ ok: false, reason: "locked", state: alreadyMaxed });
});

test("a purchase at the exact cost succeeds and subtracts it once", () => {
  const state = stateWith({ moneyCents: 1_000 });
  const result = buy(state, "bed");
  expect(result.ok).toBe(true);
  if (!result.ok) {
    return;
  }
  expect(result.state.moneyCents).toBe(0);
  expect(result.state.upgrades.bed).toBe(1);
  expect(result.state.beds).toEqual([
    { crop: "beans", progressMs: 0 },
    { crop: "beans", progressMs: 0 },
  ]);
  expect(state.moneyCents).toBe(1_000);
  expect(state.upgrades.bed).toBe(0);
  expect(state.beds).toHaveLength(1);

  const traffic = buy(stateWith({ moneyCents: 2_000 }), "traffic");
  expect(traffic.ok).toBe(true);
  if (!traffic.ok) {
    return;
  }
  expect(traffic.state.moneyCents).toBe(0);
  expect(traffic.state.upgrades.traffic).toBe(1);
  expect(traffic.state.hens).toBe(state.hens);
  expect(traffic.state.beds).toEqual(state.beds);

  const hen = buy(stateWith({ moneyCents: 2_500 }), "hens");
  expect(hen.ok).toBe(true);
  if (!hen.ok) {
    return;
  }
  expect(hen.state.hens).toBe(3);
  expect(hen.state.upgrades.hens).toBe(1);
  expect(hen.state.moneyCents).toBe(0);
});

test("corn unlocks planting, and squash stays locked until the sawmill and its purchase", () => {
  const start = stateWith({ beds: [{ crop: "beans", progressMs: 4_000 }] });
  expect(setBedCrop(start, 0, "corn")).toBe(start);
  expect(setBedCrop(start, 0, "squash")).toBe(start);
  expect(setBedCrop(start, 0, "beans")).toBe(start);
  expect(setBedCrop(start, 1, "beans")).toBe(start);
  expect(setBedCrop(start, -1, "corn")).toBe(start);
  expect(bestUnlockedCrop(start)).toBe("beans");

  const paid = stateWith({ moneyCents: 1_000_000, beds: [{ crop: "beans", progressMs: 4_000 }] });
  expect(buy(paid, "runner")).toEqual({ ok: false, reason: "locked", state: paid });
  expect(buy(paid, "squash")).toEqual({ ok: false, reason: "locked", state: paid });

  const corn = buy(paid, "corn");
  expect(corn.ok).toBe(true);
  if (!corn.ok) {
    return;
  }
  expect(corn.state.moneyCents).toBe(992_500);
  expect(setBedCrop(corn.state, 0, "corn").beds).toEqual([{ crop: "corn", progressMs: 0 }]);
  expect(setBedCrop(corn.state, 0, "squash")).toBe(corn.state);
  expect(bestUnlockedCrop(corn.state)).toBe("corn");
  expect(buy(corn.state, "squash")).toEqual({ ok: false, reason: "locked", state: corn.state });

  const sawmill = buy(paid, "sawmill");
  expect(sawmill.ok).toBe(true);
  if (!sawmill.ok) {
    return;
  }
  expect(setBedCrop(sawmill.state, 0, "squash")).toBe(sawmill.state);
  const runner = buy(sawmill.state, "runner");
  expect(runner.ok).toBe(true);
  if (!runner.ok) {
    return;
  }
  expect(runner.state.upgrades.runner).toBe(1);
  expect(runner.state.moneyCents).toBe(973_000);

  const squash = buy(sawmill.state, "squash");
  expect(squash.ok).toBe(true);
  if (!squash.ok) {
    return;
  }
  expect(setBedCrop(squash.state, 0, "squash").beds).toEqual([{ crop: "squash", progressMs: 0 }]);
  expect(bestUnlockedCrop(squash.state)).toBe("squash");

  const both = buy(squash.state, "corn");
  expect(both.ok).toBe(true);
  if (!both.ok) {
    return;
  }
  expect(bestUnlockedCrop(both.state)).toBe("squash");
});

