import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { initialState } from "../sim/index.ts";
import type { GameState, PersistedGameState } from "../sim/index.ts";
import { createSnapshot } from "./snapshot.ts";
import type { GameSnapshot } from "./snapshot.ts";
import { useHomestead } from "./useHomestead.ts";

test("a snapshot getter reads the state and clock at call time", () => {
  const stateRef = { current: initialState() };
  let now = 1_000;
  const snapshot = createSnapshot(stateRef, () => now);
  const first = snapshot();
  stateRef.current = { ...stateRef.current, moneyCents: 500 };
  now = 5_000;
  const second = snapshot();
  expect(first.now).toBe(1_000);
  expect(first.state.moneyCents).toBe(0);
  expect(second.state.moneyCents).toBe(500);
  expect(second.now).toBe(5_000);
});

test("the session hook keeps one snapshot getter and can open from a loaded state", () => {
  const loaded: PersistedGameState = { ...initialState(), moneyCents: 2_500 };
  const seen: Array<() => GameSnapshot> = [];
  const getters: Array<() => GameState> = [];
  const replacers: Array<(state: GameState) => void> = [];

  function Probe() {
    const game = useHomestead(loaded);
    const [, redraw] = useState(0);
    seen.push(game.snapshot);
    getters.push(game.getState);
    replacers.push(game.replaceState);
    if (seen.length === 1) {
      redraw(1);
    }
    return createElement("span", null, String(game.snapshot().state.moneyCents));
  }

  const markup = renderToStaticMarkup(createElement(Probe));
  expect(markup).toContain("2500");
  expect(seen.length).toBeGreaterThan(1);
  expect(seen[1]).toBe(seen[0]);
  expect(getters[1]).toBe(getters[0]);
  expect(replacers[1]).toBe(replacers[0]);
  expect(seen[0]?.().state.moneyCents).toBe(2_500);
});
