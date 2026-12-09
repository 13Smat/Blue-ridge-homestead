// @vitest-environment happy-dom
/// <reference lib="dom" />
import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { SAVE_KEY, localStorageSaveStore } from "../platform/index.ts";
import { initialState, serializeSave, tickMiniGames } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { App } from "./App.tsx";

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

function readyRush(): GameState {
  return {
    ...initialState(),
    miniGames: {
      eggSeed: 2,
      rushSeed: 1,
      offer: { phase: "ready", game: "stand_rush", id: 2, seed: 1 },
    },
  };
}

test("a customer can be served from a crate and paid", async () => {
  const storage = memory();
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: readyRush(), lastSeenAt: 1_000 }));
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

  const prompt = requireButton(host, "[data-stand-rush=prompt]");
  const scene = host.querySelector(".trail-map__scene");
  const frame = host.querySelector(".trail-map__frame");
  expect(scene?.contains(prompt)).toBe(false);
  expect(frame?.contains(prompt)).toBe(true);
  expect(prompt.style.minWidth).toBe("48px");
  expect(prompt.style.minHeight).toBe("48px");

  await act(async () => {
    prompt.click();
  });
  expect(calls).toEqual([{ event: "brh_minigame_start", props: { game: "stand_rush" } }]);
  const crate = requireButton(host, "[data-stand-rush=crate][data-good=beans]");
  expect(crate.style.minWidth).toBe("48px");
  expect(crate.style.minHeight).toBe("48px");
  expect(host.querySelector("[data-stand-rush=bubble]")?.textContent).toContain("beans");
  expect(host.querySelector("[data-stand-rush=crate][data-good=corn]")).toBeNull();
  await act(async () => {
    crate.click();
  });

  await frames.step(1_000);
  await frames.step(21_000);
  const result = host.querySelector("[data-stand-rush=result]");
  expect(result?.textContent).toContain("The stand took in $5.48 from 1 car.");
  expect(result?.getAttribute("data-reward")).toBe("548");
  expect(host.querySelector("[data-hud=money]")?.textContent).toBe("$5.48");
  expect(calls).toEqual([
    { event: "brh_minigame_start", props: { game: "stand_rush" } },
    { event: "brh_minigame_end", props: { game: "stand_rush", served: 1, streak: 1, reward: 548 } },
  ]);

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
});

test("strict mode tracks a stand rush start and end once", async () => {
  const storage = memory();
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: readyRush(), lastSeenAt: 1_000 }));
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
    requireButton(host, "[data-stand-rush=prompt]").click();
  });
  await frames.step(1_000);
  await frames.step(21_000);

  expect(calls.filter((call) => call.event === "brh_minigame_start")).toEqual([
    { event: "brh_minigame_start", props: { game: "stand_rush" } },
  ]);
  expect(calls.filter((call) => call.event === "brh_minigame_end")).toEqual([
    { event: "brh_minigame_end", props: { game: "stand_rush", served: 0, streak: 0, reward: 0 } },
  ]);

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
});

test("strict mode reports an egg hunt and the following stand rush once each", async () => {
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
  await frames.step(21_000 + 312_418);
  await act(async () => {
    requireButton(host, "[data-stand-rush=prompt]").click();
  });
  await frames.step(21_000 + 312_418 + 20_000);

  expect(calls.filter((call) => call.event === "brh_minigame_start")).toEqual([
    { event: "brh_minigame_start", props: { game: "egg_hunt" } },
    { event: "brh_minigame_start", props: { game: "stand_rush" } },
  ]);
  expect(calls.filter((call) => call.event === "brh_minigame_end").map((call) => call.props?.game)).toEqual([
    "egg_hunt",
    "stand_rush",
  ]);

  await act(async () => {
    root.unmount();
  });
  host.remove();
  frames.restore();
});
