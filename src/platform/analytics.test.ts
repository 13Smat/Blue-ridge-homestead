import { expect, test } from "vitest";
import { track } from "./analytics.ts";

test("track accepts an offline return without throwing", () => {
  expect(() =>
    track("brh_offline_return", { away_seconds: 11_100, credited_seconds: 720, payout: 1_200 }),
  ).not.toThrow();
});
