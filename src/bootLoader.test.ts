// @vitest-environment happy-dom
/// <reference lib="dom" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { expect, test } from "vitest";
import { bootCrazyGamesPortal } from "./platform/crazyGames.ts";
import { start } from "./main.tsx";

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

function showLoader(): HTMLElement {
  document.body.replaceChildren();
  const root = document.createElement("div");
  root.id = "root";
  const loader = document.createElement("div");
  loader.id = "boot-loader";
  loader.textContent = "Setting the table";
  root.append(loader);
  document.body.append(root);
  return root;
}

test("the loading card leaves once the homestead is on screen", async () => {
  await withPausedFrames(async () => {
    const root = showLoader();
    await act(async () => {
      await start(root);
    });
    expect(document.getElementById("boot-loader")).toBeNull();
    expect(document.querySelector('[data-hud="money"]')).not.toBeNull();
  });
});

test("a CrazyGames SDK timeout still shows the homestead and clears the card", async () => {
  await withPausedFrames(async () => {
    const root = showLoader();
    let delay = 0;
    let fire = (): void => {};
    const pending = start(root, () =>
      bootCrazyGamesPortal({
        loadScript: () => new Promise(() => {}),
        setTimer(ms, fn) {
          delay = ms;
          fire = fn;
          return () => {};
        },
        fallback: memory(),
      }),
    );
    expect(document.getElementById("boot-loader")).not.toBeNull();
    expect(delay).toBe(4000);
    await act(async () => {
      fire();
      await pending;
    });
    expect(document.getElementById("boot-loader")).toBeNull();
    expect(document.querySelector('[data-hud="money"]')).not.toBeNull();
  });
});

test("index.html paints the loading card inside #root", () => {
  const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
  const rootStart = html.indexOf('<div id="root">');
  const scriptStart = html.indexOf('<script type="module"');
  expect(rootStart).toBeGreaterThanOrEqual(0);
  expect(scriptStart).toBeGreaterThan(rootStart);
  const rootHtml = html.slice(rootStart, scriptStart);
  expect(rootHtml).toContain('id="boot-loader"');
  expect(rootHtml).toContain("Setting the table");
  expect(html).toContain("prefers-reduced-motion");
  expect(html).toContain('href="./favicon.svg"');
  expect(html).toContain('href="./favicon-32.png"');
  expect(html).toContain('href="./apple-touch-icon.png"');
  expect(html).not.toContain("<img");
  expect(html).not.toContain("url(");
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
