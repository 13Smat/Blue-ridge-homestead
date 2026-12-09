import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ROAD_D } from "./geometry.ts";
import type { TrailMapSceneModel } from "./model.ts";
import { TrailMapScene } from "./TrailMapScene.tsx";

const sceneDir = fileURLToPath(new URL(".", import.meta.url));

const baseModel = {
  beds: [{ crop: "beans" }, { crop: "corn" }, { crop: "squash" }],
  hasSawmill: true,
  henCount: 3,
  carsOnRoad: 2,
  carsAtStand: 1,
  cash: 42,
} satisfies TrailMapSceneModel;

function renderScene(
  overrides: Partial<TrailMapSceneModel> = {},
  options: { readonly rush?: boolean; readonly localHour?: number } = {},
): string {
  const model: TrailMapSceneModel = {
    beds: overrides.beds ?? baseModel.beds,
    hasSawmill: overrides.hasSawmill ?? baseModel.hasSawmill,
    henCount: overrides.henCount ?? baseModel.henCount,
    carsOnRoad: overrides.carsOnRoad ?? baseModel.carsOnRoad,
    carsAtStand: overrides.carsAtStand ?? baseModel.carsAtStand,
    cash: overrides.cash ?? baseModel.cash,
  };
  return renderToStaticMarkup(
    createElement(TrailMapScene, {
      model,
      rush: options.rush,
      localHour: options.localHour,
    }),
  );
}

function attrValues(markup: string, name: string): string[] {
  return [...markup.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map((match) => match[1] ?? "");
}

function countPiece(markup: string, piece: string): number {
  return [...markup.matchAll(new RegExp(`data-piece="${piece}"`, "g"))].length;
}

function openingTags(markup: string, piece: string): string[] {
  return [...markup.matchAll(new RegExp(`<[^/!][^>]*data-piece="${piece}"[^>]*>`, "g"))].map(
    (match) => match[0] ?? "",
  );
}

test("beds keep crop order", () => {
  expect(attrValues(renderScene(), "data-crop")).toEqual(["beans", "corn", "squash"]);
});

test("seven beds clamp to six crops", () => {
  const markup = renderScene({
    beds: [
      { crop: "beans" },
      { crop: "corn" },
      { crop: "squash" },
      { crop: "beans" },
      { crop: "corn" },
      { crop: "squash" },
      { crop: "beans" },
    ],
  });
  expect(attrValues(markup, "data-crop")).toHaveLength(6);
});

test("the sawmill is absent or shown once", () => {
  expect(renderScene({ hasSawmill: false })).not.toContain('data-piece="sawmill"');
  expect(countPiece(renderScene({ hasSawmill: true }), "sawmill")).toBe(1);
});

test("hens clamp from zero through eight", () => {
  expect(countPiece(renderScene({ henCount: 3 }), "hen")).toBe(3);
  expect(countPiece(renderScene({ henCount: 20 }), "hen")).toBe(8);
  expect(countPiece(renderScene({ henCount: -2 }), "hen")).toBe(0);
});

test("the plain map has no rush banner and no morning fog", () => {
  const markup = renderScene();
  expect(markup).not.toContain('data-piece="rush-banner"');
  expect(markup).not.toContain('data-piece="fog"');
  expect(countPiece(markup, "car-driving")).toBe(2);
});

test("the leaf-peeper rush stamps the parkway and adds two cars", () => {
  const markup = renderScene({ carsOnRoad: 2 }, { rush: true });
  const banner = markup.match(/data-piece="rush-banner"[^>]*>([^<]*)</);
  expect(banner?.[1]).toBe("Leaf-peepers on the Parkway!");
  expect(openingTags(markup, "rush-banner")[0]).toContain("trail-map__stamp");
  expect(markup).toContain("trail-map--rush");
  expect(countPiece(markup, "car-driving")).toBe(4);
});

test("morning fog follows the hour handed to the scene", () => {
  expect(renderScene()).not.toContain('data-piece="fog"');
  expect(renderScene({}, { localHour: 4 })).not.toContain('data-piece="fog"');
  expect(renderScene({}, { localHour: 9 })).not.toContain('data-piece="fog"');
  expect(renderScene({}, { localHour: 5 })).toContain('data-piece="fog"');
  expect(renderScene({}, { localHour: 8 })).toContain('data-piece="fog"');
  expect(renderScene({}, { localHour: 8.5 })).toContain('data-piece="fog"');
});

test("driving cars follow the parkway path", () => {
  const tags = openingTags(renderScene({ carsOnRoad: 2 }), "car-driving");
  expect(tags).toHaveLength(2);
  for (const tag of tags) {
    expect(tag).toContain("offset-path");
    expect(tag).toContain(ROAD_D);
  }
});

test("parked cars clamp to three", () => {
  expect(countPiece(renderScene({ carsAtStand: 2 }), "car-parked")).toBe(2);
  expect(countPiece(renderScene({ carsAtStand: 9 }), "car-parked")).toBe(3);
});

test("cash floors at zero", () => {
  expect(renderScene({ cash: 42 })).toContain("$42");
  expect(renderScene({ cash: -5 })).toContain("$0");
});

test("the map names the parkway", () => {
  expect(renderScene()).toContain("Blue Ridge Parkway");
});

test("hud chrome is outside the scaled scene", () => {
  const markup = renderToStaticMarkup(
    createElement(TrailMapScene, {
      model: baseModel,
      hud: createElement("p", { "data-chrome": "hud" }, "HUD"),
    }),
  );
  const classAt = markup.indexOf('class="trail-map__scene"');
  const open = markup.lastIndexOf("<div", classAt);
  let depth = 0;
  let close = -1;
  for (let i = open; i < markup.length; i += 1) {
    if (markup.startsWith("<div", i)) depth += 1;
    if (markup.startsWith("</div>", i)) {
      depth -= 1;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  expect(markup.indexOf('data-chrome="hud"')).toBeGreaterThan(close);
});

test("an empty farm still shows the coop and the stand", () => {
  const markup = renderScene({ beds: [], hasSawmill: false });
  expect(markup).toContain("Coop");
  expect(markup).toContain("Stand");
});

test("narrow portrait lays the hud under the map band", () => {
  const css = readFileSync(join(sceneDir, "trail-map.css"), "utf8");
  const at = css.search(/@media\s*\(\s*orientation:\s*portrait\s*\)\s*and\s*\(\s*max-width:\s*\d+px\s*\)/);
  expect(at).toBeGreaterThanOrEqual(0);
  const width = Number(css.slice(at).match(/max-width:\s*(\d+)px/)?.[1]);
  expect(width).toBeGreaterThanOrEqual(430);
  const next = css.indexOf("@media", at + 1);
  const block = css.slice(at, next === -1 ? undefined : next);
  expect(block).toContain("--map-band: calc(100cqw * 9 / 16)");
  expect(block).toContain("grid-template-rows: var(--map-band) auto");
  expect(block).toContain(".trail-map__frame .hud");
  expect(block).toContain("position: static");
  expect(block).toContain("grid-row: 2");
  expect(block).not.toContain("bottom: 8px");
  expect(block).toContain("min-height: 44px");
  expect(block).toContain(".trail-map__frame .egg-hunt");
  expect(block).toContain("height: var(--map-band)");
  expect(block).toContain(".trail-map__frame .shop");
  expect(block).toContain("z-index: 10");
});

test("map chrome does not counter-scale over the scene", () => {
  const uiDir = fileURLToPath(new URL("../ui/", import.meta.url));
  for (const name of ["hud.css", "settings.css", "welcome.css"]) {
    const text = readFileSync(join(uiDir, name), "utf8");
    expect(text.includes("100cqw"), name).toBe(false);
  }
  const hud = readFileSync(join(uiDir, "hud.css"), "utf8");
  expect(hud).toContain("position: fixed");
});

test("scene sources do not reference the sim layer", () => {
  const simWord = "sim";
  const forbidden = [`from "../${simWord}`, `from "./${simWord}`, `/${simWord}/`];
  const names = readdirSync(sceneDir).filter(
    (name) => name.endsWith(".ts") || name.endsWith(".tsx") || name.endsWith(".css"),
  );
  for (const name of names) {
    const text = readFileSync(join(sceneDir, name), "utf8");
    for (const needle of forbidden) {
      expect(text.includes(needle), name).toBe(false);
    }
  }
});
