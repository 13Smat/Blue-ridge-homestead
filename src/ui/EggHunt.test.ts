// @vitest-environment happy-dom
/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { SAVE_KEY, localStorageSaveStore } from "../platform/index.ts";
import { initialState, openMiniGame, serializeSave, tickMiniGames } from "../sim/index.ts";
import { App } from "./App.tsx";
import { useHomestead } from "./useHomestead.ts";
import type { MiniGameNotice } from "./useHomestead.ts";

type TrackCall = {
  event: string;
  props?: Record<string, string | number | boolean>;
};

function memory() {
  const values = new Map<string, string>();
  return {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
}

function installFrames() {
  const queue: FrameRequestCallback[] = [];
  const previousFrame = window.requestAnimationFrame;
  const previousCancel = window.cancelAnimationFrame;
  let id = 1;
  window.requestAnimationFrame = (callback) => {
    queue.push(callback);
    return id++;
  };
  window.cancelAnimationFrame = () => {};
  return {
    pump(now: number) {
      const batch = queue.splice(0, queue.length);
      for (const callback of batch) {
        callback(now);
      }
    },
    async step(now: number) {
      const batch = queue.splice(0, queue.length);
      await act(async () => {
        for (const callback of batch) {
          callback(now);
        }
      });
    },
    restore() {
      window.requestAnimationFrame = previousFrame;
      window.cancelAnimationFrame = previousCancel;
    },
  };
}

function requireButton(host: HTMLElement, selector: string): HTMLButtonElement {
  const button = host.querySelector<HTMLButtonElement>(selector);
  if (button === null) {
    throw new Error(`expected ${selector}`);
  }
  return button;
}

test("a clutch can be opened, tapped, and collected", async () => {
  const storage = memory();
  const ready = tickMiniGames(initialState(), 396_209).state;
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: ready, lastSeenAt: 1_000 }));
  const calls: TrackCall[] = [];
  const frames = installFrames();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      createElement(App, {
        storage,
        now: () => 1_000,
        track(event, props) {
          calls.push({ event, props });
        },
      }),
    );
  });

  const prompt = requireButton(host, "[data-egg-hunt=prompt]");
  const scene = host.querySelector(".trail-map__scene");
  const frame = host.querySelector(".trail-map__frame");
  expect(scene?.contains(prompt)).toBe(false);
  expect(frame?.contains(prompt)).toBe(true);
  expect(prompt.style.minWidth).toBe("48px");
  expect(prompt.style.minHeight).toBe("48px");

  await act(async () => {
    prompt.click();
  });
  expect(calls).toEqual([{ event: "brh_minigame_start", props: { game: "egg_hunt" } }]);
  const egg = requireButton(host, "[data-egg-hunt=egg][data-spot='0']");
  expect(egg.style.minWidth).toBe("48px");
  expect(egg.style.minHeight).toBe("48px");
  expect(egg.querySelector(".egg-hunt__nest")).not.toBeNull();
  expect(egg.querySelector(".egg-hunt__token")).not.toBeNull();
  const huntCss = readFileSync("src/ui/eggHunt.css", "utf8");
  expect(huntCss).toMatch(/\.egg-hunt__nest\s*\{[^}]*width:\s*46px/);
  expect(huntCss).toMatch(/\.egg-hunt__token\s*\{[^}]*width:\s*22px/);
  expect(huntCss).not.toContain("7cqw");
  await act(async () => {
    egg.click();
  });
  expect(host.querySelector("[data-egg-hunt=egg][data-spot='0']")).toBeNull();

  await frames.step(1_000);
  await frames.step(21_000);
  const result = host.querySelector("[data-egg-hunt=result]");
  expect(result?.textContent).toContain("The hens saved 5 eggs for you.");
  expect(result?.getAttribute("data-reward")).toBe("5");
  expect(calls).toEqual([
    { event: "brh_minigame_start", props: { game: "egg_hunt" } },
    { event: "brh_minigame_end", props: { game: "egg_hunt", eggs: 1, golden: 0, reward: 5 } },
  ]);
  expect(host.querySelector("[data-hud=eggs]")?.textContent).toBe("Eggs 5");
  const dismiss = requireButton(host, "[data-egg-hunt=dismiss]");
  expect(dismiss.style.minHeight).toBe("48px");
  await act(async () => {
    dismiss.click();
  });
  expect(host.querySelector("[data-egg-hunt=result]")).toBeNull();

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
});

test("a tick after the hunt ends still reports the clutch once", async () => {
  const hunting = openMiniGame(tickMiniGames(initialState(), 396_209).state).state;
  const ends: MiniGameNotice[] = [];
  const frames = installFrames();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);

  function Probe() {
    const game = useHomestead(hunting, {
      onMiniGameEnd(event) {
        ends.push(event);
      },
    });
    return createElement("span", { "data-eggs": game.state.eggs });
  }

  await act(async () => {
    root.render(createElement(Probe));
  });
  await act(async () => {
    frames.pump(1_000);
    frames.pump(21_000);
    frames.pump(22_000);
  });

  expect(host.querySelector("[data-eggs]")?.getAttribute("data-eggs")).toBe("5");
  expect(ends).toEqual([{ game: "egg_hunt", eggs: 0, golden: 0, reward: 5 }]);

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
});

test("strict mode tracks the hunt start and end once", async () => {
  const storage = memory();
  const ready = tickMiniGames(initialState(), 396_209).state;
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: ready, lastSeenAt: 1_000 }));
  const calls: TrackCall[] = [];
  const frames = installFrames();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(App, {
          storage,
          now: () => 1_000,
          track(event, props) {
            calls.push({ event, props });
          },
        }),
      ),
    );
  });

  await act(async () => {
    requireButton(host, "[data-egg-hunt=prompt]").click();
  });
  await frames.step(1_000);
  await frames.step(21_000);

  expect(calls.filter((call) => call.event === "brh_minigame_start")).toEqual([
    { event: "brh_minigame_start", props: { game: "egg_hunt" } },
  ]);
  expect(calls.filter((call) => call.event === "brh_minigame_end")).toEqual([
    { event: "brh_minigame_end", props: { game: "egg_hunt", eggs: 0, golden: 0, reward: 5 } },
  ]);

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
});

test("a hidden tab pauses the egg hunt", async () => {
  const storage = memory();
  const ready = tickMiniGames(initialState(), 396_209).state;
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: ready, lastSeenAt: 1_000 }));
  const frames = installFrames();
  let visibility: DocumentVisibilityState = "visible";
  const previous = Object.getOwnPropertyDescriptor(document, "visibilityState");
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get() {
      return visibility;
    },
  });
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(createElement(App, { storage, now: () => 1_000, track() {} }));
  });
  await act(async () => {
    requireButton(host, "[data-egg-hunt=prompt]").click();
  });

  visibility = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  await frames.step(1_000);
  await frames.step(40_000);
  expect(host.querySelector("[data-egg-hunt=field]")).not.toBeNull();
  expect(host.querySelector("[data-egg-hunt=result]")).toBeNull();

  visibility = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  await frames.step(50_000);
  await frames.step(70_000);
  expect(host.querySelector("[data-egg-hunt=result]")?.getAttribute("data-reward")).toBe("5");

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
  if (previous === undefined) {
    delete (document as { visibilityState?: DocumentVisibilityState }).visibilityState;
  } else {
    Object.defineProperty(document, "visibilityState", previous);
  }
});
