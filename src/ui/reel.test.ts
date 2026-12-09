import { expect, test } from "vitest";
import { isRushActive } from "../sim/index.ts";
import { sceneModelFromState } from "./present.ts";
import { stateAt } from "./reel.ts";

test("the reel walks empty lot, garden, stand, then fall rush", () => {
  const empty = sceneModelFromState(stateAt(0));
  expect(empty.beds).toEqual([]);
  expect(empty.henCount).toBe(0);
  expect(empty.carsAtStand).toBe(0);
  expect(isRushActive(stateAt(1_000))).toBe(false);

  const garden = sceneModelFromState(stateAt(4_000));
  expect(garden.beds.length).toBeGreaterThan(0);
  expect(garden.henCount).toBeGreaterThanOrEqual(2);
  expect(garden.carsAtStand).toBe(0);
  expect(isRushActive(stateAt(4_000))).toBe(false);

  const stand = sceneModelFromState(stateAt(8_000));
  expect(stand.beds.length).toBeGreaterThan(0);
  expect(stand.henCount).toBeGreaterThanOrEqual(2);
  expect(stand.carsAtStand).toBe(1);
  expect(isRushActive(stateAt(8_000))).toBe(false);

  const rush = stateAt(12_000);
  const shown = sceneModelFromState(rush);
  expect(shown.carsAtStand).toBe(1);
  expect(shown.henCount).toBeGreaterThanOrEqual(2);
  expect(isRushActive(rush)).toBe(true);
  expect(isRushActive(stateAt(20_000))).toBe(true);
});
