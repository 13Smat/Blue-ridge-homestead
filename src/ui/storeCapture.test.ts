import { expect, test } from "vitest";
import {
  buy,
  crops,
  currentRushCustomer,
  customersForSeed,
  incomeCentsPerMinute,
  isRushActive,
  standRush,
  unlockedGoods,
} from "../sim/index.ts";
import { captureFrame, captureSpec } from "./storeCapture.ts";
import { sceneModelFromState } from "./present.ts";

test("the capture timeline is 17 seconds at 12 fps", () => {
  expect(captureSpec.fps).toBe(12);
  expect(captureSpec.coverHoldMs + captureSpec.gameMs).toBe(17_000);
  expect(captureSpec.gameMs).toBe(captureSpec.beats.at(-1)?.untilMs);
  expect(captureSpec.beats.map((beat) => beat.id)).toEqual(["garden", "stand", "upgrade", "standRush"]);
  expect(captureSpec.beats.map((beat) => beat.shop)).toEqual([false, false, true, false]);
  expect(captureSpec.standRushStillMs).toBe(11_400);
  expect(JSON.parse(JSON.stringify(captureSpec))).toEqual(captureSpec);
});

test("the capture reel shows garden, the stand, an upgrade, then Stand Rush", () => {
  const garden = captureFrame(1_000);
  const gardenScene = sceneModelFromState(garden.state);
  expect(garden.beatId).toBe("garden");
  expect(garden.shop).toBe(false);
  expect(gardenScene.beds).toEqual([
    { crop: "beans", progressMs: 10_000, growMs: 20_000 },
    { crop: "beans", progressMs: 14_000, growMs: 20_000 },
  ]);
  expect(garden.state.beds.every((bed) => bed.progressMs > crops.beans.growMs * 0.4)).toBe(true);
  expect(garden.state.beds.every((bed) => bed.progressMs < crops.beans.growMs * 0.75)).toBe(true);
  expect(gardenScene.henCount).toBe(2);
  expect(gardenScene.carsAtStand).toBe(0);
  expect(isRushActive(garden.state)).toBe(false);
  expect(garden.state.miniGames.offer.phase).not.toBe("rushing");

  const stand = captureFrame(5_000);
  const standScene = sceneModelFromState(stand.state);
  expect(stand.beatId).toBe("stand");
  expect(stand.shop).toBe(false);
  expect(standScene.beds.length).toBe(2);
  expect(standScene.henCount).toBe(2);
  expect(standScene.carsAtStand).toBe(1);
  expect(stand.state.eggs).toBe(6);
  expect(stand.state.pantry.beans).toBe(4);
  expect(incomeCentsPerMinute(stand.state)).toBeGreaterThan(0);
  expect(isRushActive(stand.state)).toBe(false);

  const upgrade = captureFrame(9_000);
  expect(upgrade.beatId).toBe("upgrade");
  expect(upgrade.shop).toBe(true);
  expect(buy(upgrade.state, "bed").ok).toBe(true);
  expect(isRushActive(upgrade.state)).toBe(false);

  const rush = captureFrame(12_000);
  expect(rush.beatId).toBe("standRush");
  expect(rush.shop).toBe(false);
  expect(rush.state.miniGames.offer.phase).toBe("rushing");
  if (rush.state.miniGames.offer.phase !== "rushing") return;
  expect(rush.state.miniGames.offer.elapsedMs).toBe(1_000);
  expect(currentRushCustomer(rush.state.miniGames.offer)?.id).toBe(0);
  expect(isRushActive(rush.state)).toBe(false);
});

test("Stand Rush stays on the first customer through the beat", () => {
  const opened = captureFrame(11_000);
  expect(opened.state.miniGames.offer.phase).toBe("rushing");
  if (opened.state.miniGames.offer.phase !== "rushing") return;
  expect(opened.state.miniGames.offer.elapsedMs).toBe(0);
  expect(opened.state.miniGames.offer.served).toEqual([]);
  expect(opened.state.miniGames.offer.missed).toEqual([]);
  expect(opened.state.miniGames.offer.customers[0]?.arriveMs).toBe(0);
  expect(opened.state.miniGames.rushSeed).toBe(1);
  expect(opened.state.miniGames.offer.customers).toEqual(
    customersForSeed(opened.state.miniGames.rushSeed, unlockedGoods(opened.state)),
  );
  expect(currentRushCustomer(opened.state.miniGames.offer)?.id).toBe(0);

  const late = captureFrame(15_499);
  expect(late.beatId).toBe("standRush");
  if (late.state.miniGames.offer.phase !== "rushing") return;
  expect(late.state.miniGames.offer.elapsedMs).toBeLessThan(standRush.durationMs);
  expect(currentRushCustomer(late.state.miniGames.offer)?.id).toBe(0);

  const held = captureFrame(99_000);
  expect(held.beatId).toBe("standRush");
  expect(held.shop).toBe(false);
  expect(held.state.miniGames.offer.phase).toBe("rushing");
  if (held.state.miniGames.offer.phase !== "rushing") return;
  expect(held.state.miniGames.offer.elapsedMs).toBeLessThan(standRush.durationMs);
  expect(currentRushCustomer(held.state.miniGames.offer)?.id).toBe(0);

  for (let elapsed = 0; elapsed <= 20_000; elapsed += 500) {
    const frame = captureFrame(elapsed);
    expect(frame.shop).toBe(frame.beatId === "upgrade");
  }
});
