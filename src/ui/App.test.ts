import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BACKUP_KEY, SAVE_KEY, loadGame, localStorageSaveStore } from "../platform/index.ts";
import { initialState, serializeSave } from "../sim/index.ts";
import { App } from "./App.tsx";
import { formatMoney } from "./present.ts";
import { bootSession, welcomeLine } from "./welcome.ts";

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

test("app renders when browser storage is missing", () => {
  expect(() => renderToStaticMarkup(createElement(App))).not.toThrow();
});

test("a fresh save renders no welcome panel", () => {
  const markup = renderToStaticMarkup(createElement(App, { storage: memory(), now: () => 5_000 }));
  expect(markup).not.toContain('data-welcome="panel"');
  expect(markup).toContain('data-hud="money">$0<');
});

test("a long absence boots into the credited homestead and the welcome panel", () => {
  const storage = memory();
  const lastSeenAt = 1_000_000;
  const awaySeconds = 3 * 3600 + 5 * 60;
  const now = lastSeenAt + awaySeconds * 1000;
  localStorageSaveStore(storage, SAVE_KEY).save(serializeSave({ state: initialState(), lastSeenAt }));
  const loaded = loadGame({
    store: localStorageSaveStore(storage, SAVE_KEY),
    backup: localStorageSaveStore(storage, BACKUP_KEY),
    now,
  });
  const booted = bootSession(loaded, now);
  const receipt = booted.receipt;
  if (receipt === null) {
    throw new Error("expected a welcome receipt");
  }
  const markup = renderToStaticMarkup(createElement(App, { storage, now: () => now }));
  expect(markup).toContain('data-welcome="panel"');
  expect(markup).toContain(welcomeLine(receipt));
  expect(markup).toContain('data-welcome="collect"');
  expect(markup).toContain(`data-hud="money">${formatMoney(booted.state.moneyCents)}<`);
  expect(markup.indexOf("trail-map__scene")).toBeLessThan(markup.indexOf('data-welcome="panel"'));
});
