import { expect, test } from "vitest";
import { initialState } from "../sim/index.ts";
import { settlePurchase } from "./purchases.ts";

test("the first successful buy reports the purchase and the first-purchase event", () => {
  const before = { ...initialState(), moneyCents: 500_000 };
  const settled = settlePurchase(before, "bed", 4);
  expect(settled.events).toEqual([
    { event: "brh_upgrade_purchased", props: { upgrade_id: "bed", level: 1, cost: 1_000 } },
    { event: "brh_first_purchase", props: { seconds_since_start: 4 } },
  ]);
  expect(settled.state.upgrades.bed).toBe(1);
  expect(settled.state.moneyCents).toBe(499_000);
});

test("the first corn buy is a purchase, a first purchase, and an unlock", () => {
  const before = { ...initialState(), moneyCents: 500_000 };
  const settled = settlePurchase(before, "corn", 6);
  expect(settled.events).toEqual([
    { event: "brh_upgrade_purchased", props: { upgrade_id: "corn", level: 1, cost: 7_500 } },
    { event: "brh_first_purchase", props: { seconds_since_start: 6 } },
    { event: "brh_unlock", props: { what: "corn", seconds_since_start: 6 } },
  ]);
});

test("a later buy reports only the purchase", () => {
  const before = { ...initialState(), moneyCents: 500_000 };
  const first = settlePurchase(before, "bed", 4);
  const settled = settlePurchase(first.state, "traffic", 9);
  expect(settled.events).toEqual([
    { event: "brh_upgrade_purchased", props: { upgrade_id: "traffic", level: 1, cost: 2_000 } },
  ]);
});

test("buying the crate runner reports an unlock", () => {
  const before = {
    ...initialState(),
    moneyCents: 500_000,
    upgrades: { ...initialState().upgrades, sawmill: 1 },
  };
  const settled = settlePurchase(before, "runner", 15);
  expect(settled.events).toEqual([
    { event: "brh_upgrade_purchased", props: { upgrade_id: "runner", level: 1, cost: 12_000 } },
    { event: "brh_unlock", props: { what: "crate runner", seconds_since_start: 15 } },
  ]);
});

test("a failed buy reports nothing", () => {
  const before = initialState();
  const settled = settlePurchase(before, "bed", 3);
  expect(settled.events).toEqual([]);
  expect(settled.state).toBe(before);
});
