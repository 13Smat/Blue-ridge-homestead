import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { WelcomeBack } from "./WelcomeBack.tsx";
import type { WelcomeReceipt } from "./welcome.ts";

const receipt: WelcomeReceipt = {
  awaySeconds: 3 * 3600 + 5 * 60,
  creditedSeconds: 720,
  payoutCents: 1_200,
};

test("the panel shows the away line and a collect button", () => {
  const markup = renderToStaticMarkup(createElement(WelcomeBack, { receipt, onCollect: () => {} }));
  expect(markup).toContain('data-welcome="panel"');
  expect(markup).toContain("While you were away (3h 5m): +$12");
  expect(markup).toContain('type="button"');
  expect(markup).toContain('data-welcome="collect"');
  expect(markup).toContain("Collect");
});

test("a null receipt renders nothing", () => {
  const markup = renderToStaticMarkup(createElement(WelcomeBack, { receipt: null, onCollect: () => {} }));
  expect(markup).toBe("");
});
