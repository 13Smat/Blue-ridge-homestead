// @vitest-environment happy-dom
/// <reference lib="dom" />
import { StrictMode, act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { BACKUP_KEY, SAVE_KEY, loadGame, localStorageSaveStore } from "../platform/index.ts";
import { initialState, serializeSave } from "../sim/index.ts";
import { App } from "./App.tsx";
import { formatMoney } from "./present.ts";
import { WelcomeBack } from "./WelcomeBack.tsx";
import { bootSession, creditReturn } from "./welcome.ts";
import type { WelcomeReceipt } from "./welcome.ts";
import { useHomestead } from "./useHomestead.ts";

const receipt: WelcomeReceipt = {
  awaySeconds: 3 * 3600 + 5 * 60,
  creditedSeconds: 720,
  payoutCents: 1_200,
};

test("collect dismisses the panel and leaves the credited money", async () => {
  const credited = { ...initialState(), moneyCents: 4_200 };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);

  function Session() {
    const [money] = useState(credited.moneyCents);
    const [shown, setShown] = useState<WelcomeReceipt | null>(receipt);
    return createElement(
      "div",
      null,
      createElement("span", { "data-money": money }, String(money)),
      createElement(WelcomeBack, {
        receipt: shown,
        onCollect() {
          setShown(null);
        },
      }),
    );
  }

  await act(async () => {
    root.render(createElement(Session));
  });
  expect(host.querySelector("[data-welcome=panel]")).not.toBeNull();
  expect(host.textContent).toContain("While you were away (3h 5m): +$12");
  const button = host.querySelector<HTMLButtonElement>("[data-welcome=collect]");
  if (button === null) {
    throw new Error("expected a collect button");
  }
  await act(async () => {
    button.click();
  });
  expect(host.querySelector("[data-welcome=panel]")).toBeNull();
  expect(host.querySelector("[data-welcome=collect]")).toBeNull();
  expect(host.querySelector("[data-money]")?.getAttribute("data-money")).toBe("4200");
  expect(credited.moneyCents).toBe(4_200);
  await act(async () => {
    root.unmount();
  });
  host.remove();
});

test("replaceState is visible to the save snapshot immediately", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const api: { current: ReturnType<typeof useHomestead> | null } = { current: null };

  function Probe() {
    const game = useHomestead(initialState());
    api.current = game;
    return createElement("span", { "data-money": game.state.moneyCents });
  }

  await act(async () => {
    root.render(createElement(Probe));
  });
  const game = api.current;
  if (game === null) {
    throw new Error("expected a homestead");
  }
  const next = { ...game.getState(), moneyCents: 900 };
  game.replaceState(next);
  expect(game.snapshot().state.moneyCents).toBe(900);
  expect(game.getState()).toBe(next);
  await act(async () => {
    root.unmount();
  });
  host.remove();
});

async function withPausedFrames(run: () => Promise<void>) {
  const previousFrame = window.requestAnimationFrame;
  const previousCancel = window.cancelAnimationFrame;
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
  try {
    await run();
  } finally {
    window.requestAnimationFrame = previousFrame;
    window.cancelAnimationFrame = previousCancel;
  }
}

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

function visibilityDocument() {
  let visibilityState: DocumentVisibilityState = "visible";
  const listeners = new Map<string, Set<EventListener>>();
  return {
    get visibilityState() {
      return visibilityState;
    },
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      if (typeof listener !== "function") {
        return;
      }
      const set = listeners.get(type) ?? new Set<EventListener>();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
      if (typeof listener !== "function") {
        return;
      }
      listeners.get(type)?.delete(listener);
    },
    hide() {
      visibilityState = "hidden";
      fire("visibilitychange");
    },
    show() {
      visibilityState = "visible";
      fire("visibilitychange");
    },
  };

  function fire(type: string) {
    for (const listener of [...(listeners.get(type) ?? [])]) {
      listener(new Event(type));
    }
  }
}

test("a long absence publishes one return and collect does not pay again", async () => {
  await withPausedFrames(async () => {
    const storage = memory();
    const lastSeenAt = 1_000_000;
    const awaySeconds = 3 * 3600 + 5 * 60;
    const at = lastSeenAt + awaySeconds * 1000;
    localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: initialState(), lastSeenAt }));
    const loaded = loadGame({
      store: localStorageSaveStore(storage, SAVE_KEY),
      backup: localStorageSaveStore(storage, BACKUP_KEY),
      now: at,
    });
    const session = bootSession(loaded, at);
    const opened = session.receipt;
    if (opened === null) {
      throw new Error("expected a welcome receipt");
    }
    const calls: Array<{ event: string; props: Record<string, string | number | boolean> }> = [];
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(App, {
          storage,
          now: () => at,
          track(event, props) {
            calls.push({ event, props: props ?? {} });
          },
        }),
      );
    });
    expect(calls).toEqual([
      {
        event: "brh_offline_return",
        props: {
          away_seconds: opened.awaySeconds,
          credited_seconds: opened.creditedSeconds,
          payout: opened.payoutCents,
        },
      },
    ]);
    expect(host.textContent).toContain("While you were away (3h 5m):");
    const money = host.querySelector("[data-hud=money]")?.textContent;
    const button = host.querySelector<HTMLButtonElement>("[data-welcome=collect]");
    if (button === null) {
      throw new Error("expected a collect button");
    }
    await act(async () => {
      button.click();
    });
    expect(host.querySelector("[data-welcome=panel]")).toBeNull();
    expect(host.querySelector("[data-hud=money]")?.textContent).toBe(money);
    expect(calls).toHaveLength(1);
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });
});

test("showing a hidden tab publishes a new return and a second show does not", async () => {
  await withPausedFrames(async () => {
    const calls: Array<{ event: string; props: Record<string, string | number | boolean> }> = [];
    let now = 20_000;
    const page = visibilityDocument();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(App, {
          storage: memory(),
          now: () => now,
          document: page,
          track(event, props) {
            calls.push({ event, props: props ?? {} });
          },
        }),
      );
    });
    expect(calls).toEqual([]);
    expect(host.querySelector("[data-welcome=panel]")).toBeNull();
    await act(async () => {
      page.hide();
    });
    expect(calls).toEqual([]);
    now += 3 * 3600 * 1000;
    await act(async () => {
      page.show();
    });
    const first = calls[0];
    if (first === undefined) {
      throw new Error("expected an offline return");
    }
    expect(first.event).toBe("brh_offline_return");
    expect(first.props.away_seconds).toBe(3 * 3600);
    expect(typeof first.props.credited_seconds).toBe("number");
    expect(typeof first.props.payout).toBe("number");
    expect(Object.keys(first.props).sort()).toEqual(["away_seconds", "credited_seconds", "payout"]);
    expect(host.textContent).toContain("While you were away (3h 0m):");
    await act(async () => {
      page.show();
    });
    expect(calls).toHaveLength(1);
    const money = host.querySelector("[data-hud=money]")?.textContent;
    await act(async () => {
      host.querySelector<HTMLButtonElement>("[data-welcome=collect]")?.click();
    });
    expect(host.querySelector("[data-welcome=panel]")).toBeNull();
    expect(host.querySelector("[data-hud=money]")?.textContent).toBe(money);
    expect(calls).toHaveLength(1);
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });
});

test("strict mode publishes the boot return once", async () => {
  await withPausedFrames(async () => {
    const storage = memory();
    const lastSeenAt = 1_000_000;
    const awaySeconds = 3 * 3600 + 5 * 60;
    const at = lastSeenAt + awaySeconds * 1000;
    localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: initialState(), lastSeenAt }));
    const calls: unknown[] = [];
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
            now: () => at,
            track() {
              calls.push(1);
            },
          }),
        ),
      );
    });
    expect(calls).toHaveLength(1);
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });
});

test("a one minute return keeps the open panel and still credits", async () => {
  await withPausedFrames(async () => {
    const storage = memory();
    const lastSeenAt = 1_000_000;
    const awaySeconds = 3 * 3600 + 5 * 60;
    let now = lastSeenAt + awaySeconds * 1000;
    localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: initialState(), lastSeenAt }));
    const loaded = loadGame({
      store: localStorageSaveStore(storage, SAVE_KEY),
      backup: localStorageSaveStore(storage, BACKUP_KEY),
      now,
    });
    const booted = bootSession(loaded, now);
    const calls: unknown[] = [];
    const page = visibilityDocument();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(App, {
          storage,
          now: () => now,
          document: page,
          track() {
            calls.push(1);
          },
        }),
      );
    });
    expect(host.textContent).toContain("While you were away (3h 5m):");
    const hiddenAt = now;
    await act(async () => {
      page.hide();
    });
    now += 60_000;
    const credited = creditReturn(booted.state, hiddenAt, now);
    await act(async () => {
      page.show();
    });
    expect(host.querySelector("[data-welcome=panel]")).not.toBeNull();
    expect(host.textContent).toContain("While you were away (3h 5m):");
    expect(host.querySelector("[data-hud=money]")?.textContent).toBe(formatMoney(credited.state.moneyCents));
    expect(calls).toHaveLength(1);
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });
});
