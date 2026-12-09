import { expect, test } from "vitest";
import { leafRushEvent } from "./rushWatch.ts";

test("a rush that starts on a visible page is reported once at the edge", () => {
  expect(leafRushEvent(false, true, true)).toBe("brh_leaf_rush_seen");
  expect(leafRushEvent(true, true, true)).toBeUndefined();
  expect(leafRushEvent(false, true, false)).toBeUndefined();
  expect(leafRushEvent(false, false, true)).toBeUndefined();
});
