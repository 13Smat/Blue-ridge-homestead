import { expect, test } from "vitest";
import { initialState } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { formatMoney, sceneModelFromState, selectBed, shopRows } from "./present.ts";

test("formatMoney prints whole dollars or truncated cents", () => {
  expect(formatMoney(0)).toBe("$0");
  expect(formatMoney(1200)).toBe("$12");
  expect(formatMoney(40)).toBe("$0.40");
  expect(formatMoney(1250)).toBe("$12.50");
  expect(formatMoney(1250.9)).toBe("$12.50");
  expect(formatMoney(-1250)).toBe("-$12.50");
  expect(formatMoney(-40.9)).toBe("-$0.40");
});

test("the opening scene is one beans bed, two hens, and an empty stand", () => {
  expect(sceneModelFromState(initialState())).toEqual({
    beds: [{ crop: "beans", progressMs: 0, growMs: 20_000 }],
    hasSawmill: false,
    henCount: 2,
    cash: 0,
    carsOnRoad: 1,
    carsAtStand: 0,
    pantry: { beans: 0, corn: 0, squash: 0 },
    eggs: 0,
  });
});

test("selecting beans does nothing until corn is unlocked", () => {
  const fresh = initialState();
  const growing: GameState = {
    ...fresh,
    beds: [{ crop: "beans", progressMs: 4_000 }],
  };
  expect(selectBed(fresh, 0)).toBe(fresh);
  expect(selectBed(growing, 0)).toBe(growing);

  const withCorn: GameState = {
    ...growing,
    upgrades: { ...growing.upgrades, corn: 1 },
  };
  expect(selectBed(withCorn, 0).beds).toEqual([{ crop: "corn", progressMs: 0 }]);
});

test("the opening shop cannot afford a bed and locks squash", () => {
  const rows = shopRows(initialState());
  expect(rows.map((row) => row.id)).toEqual([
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
  ]);
  expect(rows.map((row) => [row.name, row.effect])).toEqual([
    ["New garden bed", "+1 bed"],
    ["Parkway Traffic", "+25% customers"],
    ["More Hens", "+1 hen"],
    ["Rich Soil", "+15% crop speed"],
    ["Nest Boxes", "+20% egg rate"],
    ["Root Cellar", "+1 hour offline"],
    ["Hand-painted Sign", "+25% sale price"],
    ["Corn", "Unlock corn"],
    ["Sawmill", "Pantry cap x2"],
    ["Crate Runner", "+20% customers, replant best crop"],
    ["Squash", "Unlock squash"],
  ]);
  expect(rows.find((row) => row.id === "bed")).toMatchObject({
    reason: "unaffordable",
    disabled: true,
    level: 0,
    max: 5,
    costLabel: "$10",
  });
  expect(rows.find((row) => row.id === "squash")).toMatchObject({
    reason: "locked",
    disabled: true,
  });
});
