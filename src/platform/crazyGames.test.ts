import { expect, test } from "vitest";
import { bootCrazyGamesPortal } from "./crazyGames.ts";
import type { SdkLoadResult, VisibilityPage } from "./crazyGames.ts";
import { BACKUP_KEY, SAVE_KEY } from "./saveStore.ts";

const sdkScript = "https://sdk.crazygames.com/crazygames-sdk-v3.js";

type Write = { key: string; value: string };

function bucket() {
  const values = new Map<string, string>();
  const writes: Write[] = [];
  return {
    writes,
    storage: {
      getItem(key: string) {
        return values.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        writes.push({ key, value });
        values.set(key, value);
      },
    },
  };
}

function idleTimer(): (ms: number, fn: () => void) => () => void {
  return () => () => {};
}

function viewOf(initial: "visible" | "hidden") {
  let visibilityState: "visible" | "hidden" | "prerender" = initial;
  const listeners = new Set<() => void>();
  const page: VisibilityPage = {
    get visibilityState() {
      return visibilityState;
    },
    addEventListener(type, listener) {
      if (type === "visibilitychange") listeners.add(listener);
    },
    removeEventListener(type, listener) {
      if (type === "visibilitychange") listeners.delete(listener);
    },
  };
  return {
    page,
    listenerCount: () => listeners.size,
    hide() {
      visibilityState = "hidden";
      for (const listener of [...listeners]) listener();
    },
    show() {
      visibilityState = "visible";
      for (const listener of [...listeners]) listener();
    },
  };
}

function freshBox(): { value: string | null } {
  return { value: null };
}

function sdkHost(input: {
  calls: string[];
  box: { value: string | null };
  init: "ok" | "fail" | "missing";
  data: "ok" | "disabled" | "bad" | "missing";
  game: "ok" | "missing";
}): unknown {
  const sdk: Record<string, unknown> = {};
  if (input.init !== "missing") {
    const mode = input.init;
    sdk.init = () => {
      input.calls.push("init");
      if (mode === "fail") return Promise.reject(new Error("init failed"));
      return undefined;
    };
  }
  if (input.data !== "missing") {
    const mode = input.data;
    const data = {
      getItem(key: string): unknown {
        if (this !== data) throw new Error("lost data this");
        input.calls.push(`get:${key}`);
        if (mode === "disabled") {
          const error = new Error("dataModuleDisabled");
          error.name = "dataModuleDisabled";
          throw error;
        }
        if (mode === "bad") return 5;
        return key === SAVE_KEY ? input.box.value : null;
      },
      setItem(key: string, value: string) {
        if (this !== data) throw new Error("lost data this");
        input.calls.push(`set:${key}`);
        if (mode === "disabled") {
          const error = new Error("dataModuleDisabled");
          error.name = "dataModuleDisabled";
          throw error;
        }
        if (key === SAVE_KEY) input.box.value = value;
      },
    };
    sdk.data = data;
  }
  if (input.game !== "missing") {
    const game = {
      gameplayStart() {
        if (this !== game) throw new Error("lost game this");
        input.calls.push("start");
      },
      gameplayStop() {
        if (this !== game) throw new Error("lost game this");
        input.calls.push("stop");
      },
    };
    sdk.game = game;
  }
  return { SDK: sdk };
}

function playCalls(calls: string[]): string[] {
  return calls.filter((call) => call === "start" || call === "stop");
}

test("a script that fails still asks for the official SDK and saves locally", async () => {
  const urls: string[] = [];
  let reads = 0;
  const fallback = bucket();
  const session = await bootCrazyGamesPortal({
    loadScript: (url) => {
      urls.push(url);
      return Promise.resolve("failed");
    },
    readSdk: () => {
      reads += 1;
      return undefined;
    },
    setTimer: idleTimer(),
    fallback: fallback.storage,
  });
  expect(urls).toEqual([sdkScript]);
  expect(reads).toBe(0);
  session.store.save("homestead");
  session.backup.save("copy");
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "homestead" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
});

test("a script rejection and an explicit timeout both save locally", async () => {
  const fallback = bucket();
  const rejected = await bootCrazyGamesPortal({
    loadScript: () => Promise.reject(new Error("blocked")),
    setTimer: idleTimer(),
    fallback: fallback.storage,
  });
  rejected.store.save("one");
  const timedOut = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("timeout" satisfies SdkLoadResult),
    setTimer: idleTimer(),
    readSdk: () => {
      throw new Error("unread");
    },
    fallback: fallback.storage,
  });
  timedOut.store.save("two");
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "one" },
    { key: SAVE_KEY, value: "two" },
  ]);
});

test("a script that never loads falls back inside a few seconds", async () => {
  let delay = 0;
  let fire = (): void => {};
  let reads = 0;
  const fallback = bucket();
  const pending = bootCrazyGamesPortal({
    loadScript: (url) => {
      expect(url).toBe(sdkScript);
      return new Promise<SdkLoadResult>(() => {});
    },
    setTimer: (ms, fn) => {
      delay = ms;
      fire = fn;
      return () => {};
    },
    readSdk: () => {
      reads += 1;
      return undefined;
    },
    fallback: fallback.storage,
  });
  expect(delay).toBeGreaterThanOrEqual(1_000);
  expect(delay).toBeLessThanOrEqual(5_000);
  fire();
  const session = await pending;
  expect(reads).toBe(0);
  session.store.save("homestead");
  session.backup.save("copy");
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "homestead" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
});

test("a loaded page with no SDK object saves locally and does not start gameplay", async () => {
  const fallback = bucket();
  const calls: string[] = [];
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => {
      calls.push("read");
      return {};
    },
    setTimer: idleTimer(),
    fallback: fallback.storage,
    page: viewOf("visible").page,
  });
  session.markPlayable();
  session.store.save("homestead");
  expect(calls).toEqual(["read"]);
  expect(fallback.writes).toEqual([{ key: SAVE_KEY, value: "homestead" }]);
});

test("a failed init saves locally and does not start gameplay", async () => {
  const calls: string[] = [];
  const box = freshBox();
  const fallback = bucket();
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => sdkHost({ calls, box, init: "fail", data: "ok", game: "ok" }),
    setTimer: idleTimer(),
    fallback: fallback.storage,
    page: viewOf("visible").page,
  });
  session.markPlayable();
  session.store.save("homestead");
  session.backup.save("copy");
  expect(calls).toEqual(["init"]);
  expect(box.value).toBeNull();
  expect(playCalls(calls)).toEqual([]);
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "homestead" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
});

test("dataModuleDisabled writes both save keys to the fallback store", async () => {
  const calls: string[] = [];
  const box = freshBox();
  const fallback = bucket();
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => sdkHost({ calls, box, init: "ok", data: "disabled", game: "ok" }),
    setTimer: idleTimer(),
    fallback: fallback.storage,
    page: viewOf("visible").page,
  });
  session.markPlayable();
  session.store.save("homestead");
  session.backup.save("copy");
  expect(box.value).toBeNull();
  expect(calls).not.toContain(`set:${BACKUP_KEY}`);
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "homestead" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
  expect(playCalls(calls)).toEqual(["start"]);
});

test("a non-string data read falls back and still stores the save locally", async () => {
  const calls: string[] = [];
  const box = freshBox();
  const fallback = bucket();
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => sdkHost({ calls, box, init: "ok", data: "bad", game: "missing" }),
    setTimer: idleTimer(),
    fallback: fallback.storage,
  });
  expect(session.store.load()).toBeNull();
  session.store.save("homestead");
  expect(box.value).toBeNull();
  expect(calls).not.toContain(`set:${SAVE_KEY}`);
  expect(fallback.writes).toEqual([{ key: SAVE_KEY, value: "homestead" }]);
});

test("a ready data module keeps the save off localStorage", async () => {
  const calls: string[] = [];
  const box = freshBox();
  const fallback = bucket();
  const view = viewOf("visible");
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => sdkHost({ calls, box, init: "missing", data: "ok", game: "ok" }),
    setTimer: idleTimer(),
    fallback: fallback.storage,
    page: view.page,
  });
  session.store.save("homestead");
  expect(session.store.load()).toBe("homestead");
  expect(box.value).toBe("homestead");
  expect(fallback.writes).toEqual([]);
  expect(calls).not.toContain("init");
  session.markPlayable();
  expect(playCalls(calls)).toEqual(["start"]);
});

test("gameplay starts when the page is visible, stops when it hides, and starts again", async () => {
  const calls: string[] = [];
  const box = freshBox();
  const view = viewOf("visible");
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => sdkHost({ calls, box, init: "ok", data: "ok", game: "ok" }),
    setTimer: idleTimer(),
    fallback: bucket().storage,
    page: view.page,
  });
  session.markPlayable();
  session.markPlayable();
  expect(view.listenerCount()).toBe(1);
  expect(playCalls(calls)).toEqual(["start"]);
  view.hide();
  expect(playCalls(calls)).toEqual(["start", "stop"]);
  view.show();
  expect(playCalls(calls)).toEqual(["start", "stop", "start"]);
  view.show();
  expect(playCalls(calls)).toEqual(["start", "stop", "start"]);
});

test("a hidden page does not start gameplay until it is visible", async () => {
  const calls: string[] = [];
  const box = freshBox();
  const view = viewOf("hidden");
  const session = await bootCrazyGamesPortal({
    loadScript: () => Promise.resolve("loaded"),
    readSdk: () => sdkHost({ calls, box, init: "ok", data: "missing", game: "ok" }),
    setTimer: idleTimer(),
    fallback: bucket().storage,
    page: view.page,
  });
  session.store.save("homestead");
  session.markPlayable();
  expect(playCalls(calls)).toEqual([]);
  view.show();
  expect(playCalls(calls)).toEqual(["start"]);
  view.hide();
  expect(playCalls(calls)).toEqual(["start", "stop"]);
});
