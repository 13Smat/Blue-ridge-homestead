import { expect, test } from "vitest";
import { sampleElapsed } from "./elapsed.ts";

test("a hidden page or a non-finite clock clears the anchor", () => {
  expect(sampleElapsed(1_000, 2_000, false)).toEqual({ anchorMs: undefined, elapsedSeconds: 0 });
  expect(sampleElapsed(1_000, Number.NaN, true)).toEqual({ anchorMs: undefined, elapsedSeconds: 0 });
  expect(sampleElapsed(1_000, Number.POSITIVE_INFINITY, true)).toEqual({
    anchorMs: undefined,
    elapsedSeconds: 0,
  });
});

test("a missing anchor or a backward clock grants no time", () => {
  expect(sampleElapsed(undefined, 1_000, true)).toEqual({ anchorMs: 1_000, elapsedSeconds: 0 });
  expect(sampleElapsed(2_000, 1_500, true)).toEqual({ anchorMs: 1_500, elapsedSeconds: 0 });
});

test("visible time moves the anchor forward", () => {
  expect(sampleElapsed(1_000, 2_500, true)).toEqual({ anchorMs: 2_500, elapsedSeconds: 1.5 });
});

test("a 90 second visible gap returns 90 seconds", () => {
  expect(sampleElapsed(0, 90_000, true)).toEqual({ anchorMs: 90_000, elapsedSeconds: 90 });
});

test("hiding drops the gap before the next visible sample", () => {
  const visible = sampleElapsed(undefined, 1_000, true);
  const hidden = sampleElapsed(visible.anchorMs, 50_000, false);
  const shown = sampleElapsed(hidden.anchorMs, 51_000, true);
  expect(hidden).toEqual({ anchorMs: undefined, elapsedSeconds: 0 });
  expect(shown).toEqual({ anchorMs: 51_000, elapsedSeconds: 0 });
  expect(sampleElapsed(shown.anchorMs, 52_000, true)).toEqual({ anchorMs: 52_000, elapsedSeconds: 1 });
});
