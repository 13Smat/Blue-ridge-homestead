/// <reference lib="dom" />
import { expect, test } from "vitest";
import { computeOffline, initialState } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { startReturnWatch } from "./returnWatch.ts";
import type { WelcomeReceipt } from "./welcome.ts";

function harness(start: GameState = initialState()) {
  let current = start;
  let now = 1_000_000;
  let visibilityState: DocumentVisibilityState = "visible";
  const replaced: GameState[] = [];
  const receipts: Array<WelcomeReceipt | null> = [];
  const listeners = new Map<string, Set<EventListener>>();

  function add(type: string, listener: EventListenerOrEventListenerObject) {
    if (typeof listener !== "function") {
      return;
    }
    const set = listeners.get(type) ?? new Set<EventListener>();
    set.add(listener);
    listeners.set(type, set);
  }

  function remove(type: string, listener: EventListenerOrEventListenerObject) {
    if (typeof listener !== "function") {
      return;
    }
    listeners.get(type)?.delete(listener);
  }

  function fire(type: string) {
    for (const listener of [...(listeners.get(type) ?? [])]) {
      listener(new Event(type));
    }
  }

  const stop = startReturnWatch({
    getState: () => current,
    replaceState(next) {
      current = next;
      replaced.push(next);
    },
    onReceipt(receipt) {
      receipts.push(receipt);
    },
    now: () => now,
    document: {
      get visibilityState() {
        return visibilityState;
      },
      addEventListener: add,
      removeEventListener: remove,
    },
  });

  return {
    replaced,
    receipts,
    stop,
    get state() {
      return current;
    },
    advance(ms: number) {
      now += ms;
    },
    hide() {
      visibilityState = "hidden";
      fire("visibilitychange");
    },
    show() {
      visibilityState = "visible";
      fire("visibilitychange");
    },
    offline(awayMs: number, from: GameState = start) {
      return computeOffline({ state: from, lastSeenAt: 1_000_000, now: 1_000_000 + awayMs });
    },
  };
}

test("a visible event before any hide does nothing", () => {
  const run = harness();
  run.show();
  expect(run.replaced).toEqual([]);
  expect(run.receipts).toEqual([]);
});

test("hiding remembers the clock and does not credit", () => {
  const run = harness();
  run.hide();
  run.advance(3 * 3600 * 1000);
  expect(run.replaced).toEqual([]);
  expect(run.receipts).toEqual([]);
});

test("showing the tab after three hours credits once", () => {
  const started = initialState();
  const run = harness(started);
  const awayMs = 3 * 3600 * 1000;
  run.hide();
  run.advance(awayMs);
  run.show();
  const expected = run.offline(awayMs);
  expect(run.replaced).toEqual([expected.state]);
  expect(run.receipts).toEqual([
    {
      awaySeconds: 3 * 3600,
      creditedSeconds: expected.creditedSeconds,
      payoutCents: expected.payout,
    },
  ]);
  run.show();
  expect(run.replaced).toHaveLength(1);
  expect(run.receipts).toHaveLength(1);
});

test("a one minute hide credits and skips the panel", () => {
  const started = initialState();
  const run = harness(started);
  run.hide();
  run.advance(60_000);
  run.show();
  const expected = run.offline(60_000);
  expect(run.receipts).toEqual([null]);
  expect(run.replaced).toEqual([expected.state]);
  expect(run.state.seasonClock).toBe(expected.state.seasonClock);
});

test("stopping the watch ignores a later return", () => {
  const run = harness();
  run.stop();
  run.hide();
  run.advance(3 * 3600 * 1000);
  run.show();
  expect(run.replaced).toEqual([]);
  expect(run.receipts).toEqual([]);
});
