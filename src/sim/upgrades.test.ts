import { expect, test } from "vitest";
import { costCents, initialState, upgrades } from "./index.ts";
import type { UpgradeId } from "./index.ts";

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
