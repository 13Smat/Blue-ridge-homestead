// @vitest-environment happy-dom
/// <reference lib="dom" />
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { OPT_OUT_STORAGE_KEY } from "../platform/index.ts";
import { App } from "./App.tsx";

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

test("the settings switch keeps analytics off across a remount", async () => {
  await withPausedFrames(async () => {
    localStorage.removeItem(OPT_OUT_STORAGE_KEY);
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(createElement(App, { storage: memory(), now: () => 5_000 }));
    });
    const open = host.querySelector<HTMLButtonElement>("[data-hud=settings]");
    if (open === null) throw new Error("expected a settings button");
    await act(async () => {
      open.click();
    });
    const firstSwitch = host.querySelector<HTMLButtonElement>("[data-settings=analytics]");
    if (firstSwitch === null) throw new Error("expected an analytics switch");
    expect(firstSwitch.getAttribute("aria-checked")).toBe("true");
    expect(host.textContent).toContain("Anonymous gameplay stats help us improve the game. No personal data.");
    await act(async () => {
      firstSwitch.click();
    });
    expect(localStorage.getItem(OPT_OUT_STORAGE_KEY)).toBe("1");
    expect(firstSwitch.getAttribute("aria-checked")).toBe("false");
    expect(firstSwitch.textContent).toBe("Analytics off");
    await act(async () => {
      root.unmount();
    });

    const nextHost = document.createElement("div");
    document.body.append(nextHost);
    const nextRoot = createRoot(nextHost);
    await act(async () => {
      nextRoot.render(createElement(App, { storage: memory(), now: () => 5_000 }));
    });
    await act(async () => {
      nextHost.querySelector<HTMLButtonElement>("[data-hud=settings]")?.click();
    });
    const remounted = nextHost.querySelector<HTMLButtonElement>("[data-settings=analytics]");
    expect(remounted?.getAttribute("aria-checked")).toBe("false");
    expect(remounted?.textContent).toBe("Analytics off");
    await act(async () => {
      remounted?.click();
    });
    expect(localStorage.getItem(OPT_OUT_STORAGE_KEY)).not.toBe("1");
    await act(async () => {
      nextRoot.unmount();
    });
    host.remove();
    nextHost.remove();
    localStorage.removeItem(OPT_OUT_STORAGE_KEY);
  });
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
