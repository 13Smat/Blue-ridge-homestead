import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { initialState } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { Shop } from "./Shop.tsx";

function renderShop(state: GameState): string {
  return renderToStaticMarkup(createElement(Shop, { state, onBuy: () => {}, onClose: () => {} }));
}

function buyTag(markup: string, id: string): string {
  return markup.match(new RegExp(`<button[^>]*data-upgrade="${id}"[^>]*>`))?.[0] ?? "";
}

test("a new game disables the bed for cost and squash until the sawmill", () => {
  const markup = renderShop(initialState());
  const bed = buyTag(markup, "bed");
  const squash = buyTag(markup, "squash");
  expect(bed).toContain("disabled");
  expect(bed).toContain('data-reason="unaffordable"');
  expect(squash).toContain("disabled");
  expect(squash).toContain('data-reason="locked"');
  expect(markup).toContain("Needs sawmill");
});

test("cash for a bed readies that buy, and owned corn is maxed", () => {
  const fresh = initialState();
  const markup = renderShop({
    ...fresh,
    moneyCents: 100_000,
    upgrades: { ...fresh.upgrades, corn: 1 },
  });
  const bed = buyTag(markup, "bed");
  const corn = buyTag(markup, "corn");
  expect(bed).not.toContain("disabled");
  expect(bed).toContain('data-reason="ready"');
  expect(corn).toContain("disabled");
  expect(corn).toContain('data-reason="maxed"');
  expect(markup).toContain("Maxed");
});
