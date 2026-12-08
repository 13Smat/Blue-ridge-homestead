import { useEffect } from "react";
import { serializeSave } from "../sim/save.ts";
import type { GameState } from "../sim/types.ts";
import type { SaveStore } from "./saveStore.ts";

const defaultIntervalMs = 10_000;

type IntervalSchedule = {
  setInterval: (fn: () => void, ms: number) => number;
  clearInterval: (id: number) => void;
};

export function startAutosave(input: {
  store: SaveStore;
  snapshot: () => { state: GameState; now: number };
  intervalMs?: number;
  document?: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
  pagehideTarget?: Pick<Window, "addEventListener" | "removeEventListener">;
  schedule?: IntervalSchedule;
}): () => void {
  const schedule = input.schedule ?? browserSchedule();
  const targetDocument = input.document ?? liveDocument();
  const pagehideTarget = input.pagehideTarget ?? liveWindow();
  let active = true;
  const write = () => {
    if (!active) {
      return;
    }
    const snap = input.snapshot();
    input.store.save(serializeSave({ state: snap.state, lastSeenAt: snap.now }));
  };
  const onVisibility = () => {
    if (targetDocument?.visibilityState === "hidden") {
      write();
    }
  };
  const timer = schedule.setInterval(write, input.intervalMs ?? defaultIntervalMs);
  targetDocument?.addEventListener("visibilitychange", onVisibility);
  pagehideTarget?.addEventListener("pagehide", write);
  return () => {
    active = false;
    schedule.clearInterval(timer);
    targetDocument?.removeEventListener("visibilitychange", onVisibility);
    pagehideTarget?.removeEventListener("pagehide", write);
  };
}

export function useAutosave(
  store: SaveStore,
  snapshot: () => { state: GameState; now: number },
): void {
  useEffect(() => startAutosave({ store, snapshot }), [store, snapshot]);
}

function browserSchedule(): IntervalSchedule {
  const handles = new Map<number, unknown>();
  let nextId = 1;
  return {
    setInterval(fn, ms) {
      const id = nextId;
      nextId += 1;
      handles.set(id, setInterval(fn, ms));
      return id;
    },
    clearInterval(id) {
      const handle = handles.get(id);
      if (handle === undefined) {
        return;
      }
      handles.delete(id);
      Reflect.apply(clearInterval, undefined, [handle]);
    },
  };
}

function liveDocument():
  | Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">
  | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  return document;
}

function liveWindow(): Pick<Window, "addEventListener" | "removeEventListener"> | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return window;
}
