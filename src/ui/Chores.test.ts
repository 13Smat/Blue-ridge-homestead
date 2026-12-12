// @vitest-environment happy-dom
/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { SAVE_KEY, localStorageSaveStore } from "../platform/index.ts";
import { choreGapForSeed, initialState, serializeSave } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { App } from "./App.tsx";
import { Chores } from "./Chores.tsx";
import { useHomestead } from "./useHomestead.ts";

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

function almostDue(next: "harvest" | "feed", id: number): GameState {
  const gapMs = choreGapForSeed(id);
  return {
    ...initialState(),
    chores: {
      seed: id,
      offer: { phase: "charging", elapsedMs: gapMs - 1, gapMs, next, id },
    },
  };
}

function moneyCents(host: HTMLElement): number {
  const text = host.querySelector("[data-hud='money']")?.textContent ?? "$0";
  const negative = text.startsWith("-");
  const cents = Math.round(Number(text.replace(/[^0-9.]/g, "")) * 100);
  return negative ? -cents : cents;
}

function callsNamed(calls: TrackCall[], event: string): TrackCall[] {
  return calls.filter((call) => call.event === event);
}

function rewardOf(calls: TrackCall[], event: string): number {
  const reward = callsNamed(calls, event).at(-1)?.props?.reward;
  if (typeof reward !== "number") {
    throw new Error(`missing ${event} reward`);
  }
  return reward;
}

async function renderSaved(state: GameState, calls: TrackCall[]) {
  const storage = memory();
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state, lastSeenAt: 1_000 }));
  const frames = installFrames();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      createElement(App, {
        storage,
        now: () => 1_000,
        track: (event, props) => {
          calls.push({ event, props });
        },
      }),
    );
  });
  return {
    host,
    frames,
    async offer() {
      await frames.step(1_000);
      await frames.step(2_000);
    },
    async cleanup() {
      await act(async () => {
        root.unmount();
      });
      host.remove();
      frames.restore();
    },
  };
}

test("a ripe row can be picked by tap and pays the snapped reward", async () => {
  const calls: TrackCall[] = [];
  const view = await renderSaved(almostDue("harvest", 1), calls);
  try {
    await view.offer();
    const plants = [...view.host.querySelectorAll<HTMLButtonElement>("[data-chore-plant]")];
    expect(plants.length).toBeGreaterThanOrEqual(5);
    expect(plants.length).toBeLessThanOrEqual(8);
    expect(view.host.querySelector("[data-chore='banner']")?.textContent).toBe("Ripe for picking");
    expect(view.host.querySelectorAll(".trail-map__bed--ripe").length).toBeGreaterThan(0);
    const basket = view.host.querySelector<HTMLButtonElement>("[data-chore='basket']");
    expect(basket?.style.minWidth).toBe("48px");
    expect(basket?.style.minHeight).toBe("48px");
    const bed = view.host.querySelector<HTMLButtonElement>("[data-bed='0']");
    const crop = bed?.getAttribute("data-crop");
    bed?.click();
    expect(bed?.getAttribute("data-crop")).toBe(crop);
    for (const plant of plants) {
      expect(plant.style.minWidth).toBe("48px");
      expect(plant.style.minHeight).toBe("48px");
    }
    const before = moneyCents(view.host);
    await act(async () => {
      plants[0]?.click();
      plants[0]?.click();
    });
    let next = view.host.querySelector<HTMLButtonElement>("[data-chore-plant]");
    while (next !== null) {
      const plant = next;
      await act(async () => {
        plant.click();
      });
      next = view.host.querySelector<HTMLButtonElement>("[data-chore-plant]");
    }
    const reward = rewardOf(calls, "chore_completed");
    expect(callsNamed(calls, "chore_offered").map((call) => call.props?.chore)).toEqual(["harvest"]);
    expect(callsNamed(calls, "chore_started")).toHaveLength(1);
    expect(callsNamed(calls, "chore_completed")).toHaveLength(1);
    expect(rewardOf(calls, "chore_started")).toBe(reward);
    expect(rewardOf(calls, "chore_offered")).toBe(reward);
    expect(moneyCents(view.host) - before).toBe(reward);
    const floats = [...view.host.querySelectorAll("[data-chore='float']")];
    const shown = floats.reduce((sum, node) => sum + Number(node.getAttribute("data-cents")), 0);
    expect(shown).toBe(reward);
    expect(view.host.textContent?.includes("fail")).toBe(false);
  } finally {
    await view.cleanup();
  }
});

test("an ignored harvest settles and idle income keeps running", async () => {
  const calls: TrackCall[] = [];
  const view = await renderSaved(almostDue("harvest", 1), calls);
  try {
    await view.offer();
    expect(view.host.querySelector("[data-chore-plant]")).not.toBeNull();
    const before = moneyCents(view.host);
    await view.frames.step(47_000);
    expect(view.host.querySelector("[data-chore-plant]")).toBeNull();
    expect(view.host.querySelector(".trail-map__bed--ripe")).toBeNull();
    expect(callsNamed(calls, "chore_expired").map((call) => call.props)).toEqual([{ chore: "harvest", reward: 0 }]);
    expect(moneyCents(view.host)).toBeGreaterThan(before);
    expect(callsNamed(calls, "chore_started")).toHaveLength(0);
  } finally {
    await view.cleanup();
  }
});

test("hungry hens can be fed by tap and the eggs wait out the scratch", async () => {
  const calls: TrackCall[] = [];
  const view = await renderSaved(almostDue("feed", 2), calls);
  try {
    await view.offer();
    expect(view.host.querySelector("[data-chore='banner']")?.textContent).toBe("Hungry hens");
    expect(view.host.querySelector("[data-chore='bubble']")?.textContent).toBe("Hungry");
    expect(view.host.querySelectorAll(".trail-map__hen--hungry").length).toBeGreaterThan(0);
    expect(view.host.querySelector("[data-chore-egg]")).toBeNull();
    const scoop = view.host.querySelector<HTMLButtonElement>("[data-chore='scoop']");
    expect(scoop?.style.minWidth).toBe("48px");
    expect(scoop?.getAttribute("aria-label")).toBe("Scatter feed");
    const before = moneyCents(view.host);
    await act(async () => {
      scoop?.click();
    });
    expect(view.host.querySelector("[data-chore='banner']")?.textContent).toBe("The hens are scratching");
    expect(view.host.querySelector("[data-chore-egg]")).toBeNull();
    await view.frames.step(2_400);
    expect(view.host.querySelector("[data-chore-egg]")).toBeNull();
    await view.frames.step(3_200);
    expect(view.host.querySelector("[data-chore='banner']")?.textContent).toBe("Gather the eggs");
    const eggs = [...view.host.querySelectorAll<HTMLButtonElement>("[data-chore-egg]")];
    expect(eggs).toHaveLength(4);
    const nests = view.host.querySelector(".chore__nests");
    expect(nests).not.toBeNull();
    expect(view.host.querySelector(".chore__coop")?.querySelector("[data-chore-egg]")).toBeNull();
    expect(view.host.querySelector("[data-chore='yard']")).toBeNull();
    for (const egg of eggs) {
      expect(egg.style.minWidth).toBe("48px");
      expect(egg.style.minHeight).toBe("48px");
      expect(nests?.contains(egg)).toBe(true);
      expect(egg.querySelector(".chore__nest")).not.toBeNull();
      expect(egg.querySelector(".chore__egg-art")).not.toBeNull();
    }
    let next = view.host.querySelector<HTMLButtonElement>("[data-chore-egg]");
    while (next !== null) {
      const egg = next;
      await act(async () => {
        egg.click();
      });
      next = view.host.querySelector<HTMLButtonElement>("[data-chore-egg]");
    }
    const reward = rewardOf(calls, "chore_completed");
    expect(callsNamed(calls, "chore_started").map((call) => call.props?.chore)).toEqual(["feed"]);
    expect(rewardOf(calls, "chore_offered")).toBe(reward);
    expect(moneyCents(view.host) - before).toBe(reward);
    expect(view.host.querySelector(".trail-map__hen--hungry")).toBeNull();
  } finally {
    await view.cleanup();
  }
});

function offeredHarvest(): GameState {
  return {
    ...initialState(),
    chores: {
      seed: 1,
      offer: {
        phase: "offered",
        chore: "harvest",
        id: 1,
        seed: 1,
        elapsedMs: 0,
        rewardCents: 600,
        plantCount: 6,
      },
    },
  };
}

function offeredFeed(): GameState {
  return {
    ...initialState(),
    chores: {
      seed: 2,
      offer: {
        phase: "offered",
        chore: "feed",
        id: 2,
        seed: 2,
        elapsedMs: 0,
        rewardCents: 400,
        eggCount: 4,
      },
    },
  };
}

function Play({ start }: { readonly start: GameState }) {
  const game = useHomestead(start);
  return createElement(Chores, {
    offer: game.state.chores.offer,
    onPick: game.pick,
    onFeed: game.feed,
    onGather: game.gather,
  });
}

test("a drag across the row picks each plant once", async () => {
  const frames = installFrames();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const previous = document.elementFromPoint.bind(document);
  try {
    await act(async () => {
      root.render(createElement(Play, { start: offeredHarvest() }));
    });
    const garden = host.querySelector(".chore__garden");
    const plants = [...host.querySelectorAll<HTMLElement>("[data-chore-plant]")];
    expect(plants).toHaveLength(6);
    document.elementFromPoint = () => plants[0] ?? null;
    await act(async () => {
      garden?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 4, clientY: 4, pointerId: 1 }));
    });
    document.elementFromPoint = () => plants[1] ?? null;
    await act(async () => {
      garden?.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 40, clientY: 4, pointerId: 1 }));
    });
    document.elementFromPoint = () => plants[1] ?? null;
    await act(async () => {
      garden?.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: 42, clientY: 4, pointerId: 1 }));
    });
    expect(host.querySelectorAll("[data-chore-plant]")).toHaveLength(4);
    expect(host.querySelectorAll("[data-chore='float']")).toHaveLength(2);
  } finally {
    document.elementFromPoint = previous;
    await act(async () => {
      root.unmount();
    });
    host.remove();
    frames.restore();
  }
});

test("dragging the scoop onto the yard scatters the grain", async () => {
  const frames = installFrames();
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const previous = document.elementFromPoint.bind(document);
  try {
    await act(async () => {
      root.render(createElement(Play, { start: offeredFeed() }));
    });
    const coop = host.querySelector(".chore__coop");
    const scoop = host.querySelector<HTMLElement>("[data-chore='scoop']");
    const yard = host.querySelector<HTMLElement>("[data-chore='yard']");
    if (scoop === null || yard === null || coop === null) {
      throw new Error("expected the scoop and the yard");
    }
    document.elementFromPoint = () => scoop;
    await act(async () => {
      coop.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 8, clientY: 8, pointerId: 1 }));
    });
    document.elementFromPoint = () => yard;
    await act(async () => {
      coop.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 80, clientY: 40, pointerId: 1 }));
    });
    expect(host.querySelector("[data-chore='banner']")?.textContent).toBe("The hens are scratching");
    expect(host.querySelector("[data-chore='scoop']")).toBeNull();
    expect(host.querySelector("[data-chore-egg]")).toBeNull();
  } finally {
    document.elementFromPoint = previous;
    await act(async () => {
      root.unmount();
    });
    host.remove();
    frames.restore();
  }
});

test("chore motion collapses to a fade and the portrait map keeps the overlay", () => {
  const choresCss = readFileSync("src/ui/chores.css", "utf8");
  const sceneCss = readFileSync("src/scene/trail-map.css", "utf8");
  expect(choresCss).toContain("prefers-reduced-motion");
  expect(choresCss).toContain("chore-fade");
  expect(sceneCss).toContain("trail-map__bed--ripe");
  expect(sceneCss).toContain("trail-map__hen--hungry");
  expect(sceneCss).toContain(".trail-map__frame .chore");
  expect(choresCss).toMatch(/grid-template-columns:\s*repeat\(2,\s*48px\)/);
  expect(choresCss).toMatch(/top:\s*max\(52px,\s*36%\)/);
  expect(choresCss).toMatch(/\.chore__nests\s*\{[^}]*top:\s*52px/);
  expect(choresCss).toMatch(/\.chore__banner\s*\{[^}]*bottom:\s*8px/);
  expect(choresCss).toMatch(/\.chore__nest\s*\{[^}]*width:\s*46px/);
  expect(choresCss).toMatch(/\.chore__egg-art\s*\{[^}]*width:\s*22px/);
  const reduced = sceneCss.slice(sceneCss.lastIndexOf("prefers-reduced-motion"));
  expect(reduced).toContain("animation: none");
});
