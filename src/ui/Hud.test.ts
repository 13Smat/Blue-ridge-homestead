import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { initialState } from "../sim/index.ts";
import { Hud } from "./Hud.tsx";

test("the closed shop hud stamps money, pantry, eggs, and income", () => {
  const markup = renderToStaticMarkup(
    createElement(Hud, { state: initialState(), shopOpen: false, onToggleShop: () => {} }),
  );
  expect(markup).toContain('data-hud="money">$0<');
  expect(markup).toContain('data-hud="pantry">Pantry 0/60<');
  expect(markup).toContain('data-hud="eggs">Eggs 0<');
  expect(markup).toContain('data-hud="rate">$12/min<');
  expect(markup).toContain('aria-expanded="false"');
});
