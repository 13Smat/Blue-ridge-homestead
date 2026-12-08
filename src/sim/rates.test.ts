import { expect, test } from "vitest";
import { incomeCentsPerMinute, initialState } from "./index.ts";

test("a fresh homestead earns 1200 cents a minute", () => {
  expect(incomeCentsPerMinute(initialState())).toBe(1200);
});

test("one sign level raises that same supply to 1500 cents a minute", () => {
  const fresh = initialState();
  const signed = { ...fresh, upgrades: { ...fresh.upgrades, sign: 1 } };
  expect(incomeCentsPerMinute(signed)).toBe(1500);
});

test("leaf-peeper demand sells more once the beds outgrow the stand", () => {
  const fresh = initialState();
  const busy = {
    ...fresh,
    beds: Array.from({ length: 4 }, () => ({ crop: "beans" as const, progressMs: 0 })),
  };
  expect(incomeCentsPerMinute(busy)).toBe(2_400);
  expect(incomeCentsPerMinute({ ...busy, seasonClock: 20 * 60 * 1000 })).toBe(3_000);
});
