import { flushSync } from "react-dom";
import { customersForSeed, initialState, unlockedGoods } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";

export const CAPTURE_MARKER = "brh-store-capture";

export const captureSpec = {
  coverHoldMs: 1_500,
  fps: 12,
  gameMs: 15_500,
  standRushStillMs: 11_400,
  beats: [
    { id: "garden", untilMs: 3_500, shop: false },
    { id: "stand", untilMs: 7_500, shop: false },
    { id: "upgrade", untilMs: 11_000, shop: true },
    { id: "standRush", untilMs: 15_500, shop: false },
  ],
} as const;

export type CaptureBeatId = (typeof captureSpec.beats)[number]["id"];

export type CaptureFrame = {
  readonly beatId: CaptureBeatId;
  readonly state: GameState;
  readonly shop: boolean;
};

const beanBeds = [
  { crop: "beans" as const, progressMs: 10_000 },
  { crop: "beans" as const, progressMs: 14_000 },
];

function homestead(patch: Partial<GameState>): GameState {
  return { ...initialState(), ...patch };
}

const garden = homestead({
  beds: beanBeds,
  hens: 2,
  eggs: 0,
  pantry: { beans: 0, corn: 0, squash: 0 },
  moneyCents: 0,
  seasonClock: 0,
});

const stand = homestead({
  beds: beanBeds,
  hens: 2,
  eggs: 6,
  pantry: { beans: 4, corn: 0, squash: 0 },
  moneyCents: 1_860,
  seasonClock: 0,
});

const upgrade = { ...stand, moneyCents: 2_500 };

function standRushState(elapsedMs: number): GameState {
  const goods = unlockedGoods(stand);
  return {
    ...stand,
    miniGames: {
      ...stand.miniGames,
      offer: {
        phase: "rushing",
        id: stand.miniGames.offer.id,
        seed: stand.miniGames.rushSeed,
        elapsedMs,
        customers: customersForSeed(stand.miniGames.rushSeed, goods),
        served: [],
        missed: [],
        streak: 0,
        bestStreak: 0,
      },
    },
  };
}

export function captureFrame(elapsedMs: number): CaptureFrame {
  const timeMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  let startMs = 0;
  for (const beat of captureSpec.beats) {
    if (timeMs < beat.untilMs) {
      return frameFor(beat.id, beat.shop, timeMs - startMs);
    }
    startMs = beat.untilMs;
  }
  const last = captureSpec.beats[captureSpec.beats.length - 1];
  if (last === undefined) {
    return frameFor("garden", false, 0);
  }
  const previous = captureSpec.beats[captureSpec.beats.length - 2];
  const beatStart = previous === undefined ? 0 : previous.untilMs;
  return frameFor(last.id, last.shop, last.untilMs - 1 - beatStart);
}

function frameFor(beatId: CaptureBeatId, shop: boolean, intoBeatMs: number): CaptureFrame {
  if (beatId === "garden") return { beatId, shop, state: garden };
  if (beatId === "stand") return { beatId, shop, state: stand };
  if (beatId === "upgrade") return { beatId, shop, state: upgrade };
  return { beatId, shop, state: standRushState(Math.max(0, intoBeatMs)) };
}

type CaptureWindow = Window & {
  __brhCaptureSpec?: {
    coverHoldMs: number;
    fps: number;
    gameMs: number;
    standRushStillMs: number;
    beats: { id: string; untilMs: number; shop: boolean }[];
  };
  __brhCaptureFrame?: (elapsedMs: number) => Promise<void>;
};

function captureWindow(): CaptureWindow {
  return window;
}

export function installStoreCapture(replaceState: (state: GameState) => void): () => void {
  const root = document.documentElement;
  root.dataset.brhCapture = "1";
  root.setAttribute("data-brh-store-capture", CAPTURE_MARKER);
  const style = document.createElement("style");
  style.textContent = "html, body, * { cursor: none !important; } html, body { overflow: hidden !important; }";
  document.head.append(style);
  const page = captureWindow();
  page.__brhCaptureSpec = {
    coverHoldMs: captureSpec.coverHoldMs,
    fps: captureSpec.fps,
    gameMs: captureSpec.gameMs,
    standRushStillMs: captureSpec.standRushStillMs,
    beats: captureSpec.beats.map((beat) => ({
      id: beat.id,
      untilMs: beat.untilMs,
      shop: beat.shop,
    })),
  };
  const paint = (elapsedMs: number) => {
    const frame = captureFrame(elapsedMs);
    flushSync(() => {
      replaceState(frame.state);
    });
    const button = document.querySelector("[data-hud=upgrades]");
    if (!(button instanceof HTMLButtonElement)) {
      throw new Error("missing upgrades button");
    }
    const open = button.getAttribute("aria-expanded") === "true";
    if (open !== frame.shop) button.click();
  };
  page.__brhCaptureFrame = (elapsedMs) =>
    new Promise((resolve) => {
      paint(elapsedMs);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  paint(0);
  return () => {
    style.remove();
    delete page.__brhCaptureSpec;
    delete page.__brhCaptureFrame;
    delete root.dataset.brhCapture;
    root.removeAttribute("data-brh-store-capture");
  };
}
