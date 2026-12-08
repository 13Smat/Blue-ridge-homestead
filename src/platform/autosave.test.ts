/// <reference lib="dom" />
import { expect, test } from "vitest";
import { initialState, parseSave } from "../sim/index.ts";
import { startAutosave } from "./autosave.ts";
import type { SaveStore } from "./saveStore.ts";

function harness() {
  const saved: string[] = [];
  const store: SaveStore = {
    load() {
      return null;
    },
    save(value) {
      saved.push(value);
    },
  };
  let now = 1_000;
  let visibilityState: DocumentVisibilityState = "visible";
  const listeners = new Map<string, Set<EventListener>>();
  const timers: Array<{ fn: () => void; ms: number } | undefined> = [];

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

  const stop = startAutosave({
    store,
    snapshot: () => ({ state: initialState(), now }),
    document: {
      get visibilityState() {
        return visibilityState;
      },
      addEventListener: add,
      removeEventListener: remove,
    },
    pagehideTarget: {
      addEventListener: add,
      removeEventListener: remove,
    },
    schedule: {
      setInterval(fn, ms) {
        timers.push({ fn, ms });
        return timers.length;
      },
      clearInterval(id) {
        timers[id - 1] = undefined;
      },
    },
  });

  return {
    saved,
    timers,
    stop,
    setNow(next: number) {
      now = next;
    },
    hide() {
      visibilityState = "hidden";
      fire("visibilitychange");
    },
    show() {
      visibilityState = "visible";
      fire("visibilitychange");
    },
    pagehide() {
      fire("pagehide");
    },
  };

  function fire(type: string) {
    for (const listener of [...(listeners.get(type) ?? [])]) {
      listener(new Event(type));
    }
  }
}

function lastSeenAt(raw: string): number {
  const parsed = parseSave(raw);
  if (parsed.kind !== "ok") {
    throw new Error("expected a save");
  }
  return parsed.save.lastSeenAt;
}

test("autosave writes every ten seconds and not before the interval fires", () => {
  const run = harness();
  expect(run.saved).toEqual([]);
  expect(run.timers.map((timer) => timer?.ms)).toEqual([10_000]);
  const timer = run.timers[0];
  if (timer === undefined) {
    throw new Error("expected an interval");
  }
  timer.fn();
  expect(run.saved).toHaveLength(1);
  expect(lastSeenAt(run.saved[0] ?? "")).toBe(1_000);
  run.setNow(11_000);
  timer.fn();
  expect(lastSeenAt(run.saved[1] ?? "")).toBe(11_000);
});

test("hiding the document saves and showing it does not", () => {
  const run = harness();
  run.hide();
  expect(run.saved).toHaveLength(1);
  run.show();
  expect(run.saved).toHaveLength(1);
});

test("pagehide saves once", () => {
  const run = harness();
  run.pagehide();
  expect(run.saved).toHaveLength(1);
  expect(lastSeenAt(run.saved[0] ?? "")).toBe(1_000);
});

test("dispose stops the interval, hiding, and pagehide", () => {
  const run = harness();
  const timer = run.timers[0];
  run.stop();
  timer?.fn();
  run.hide();
  run.pagehide();
  expect(run.saved).toEqual([]);
});
