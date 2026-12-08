import { beds, costCents, cropIds, crops, upgrades } from "./content.ts";
import type { BuyResult, CropId, GameState, UpgradeId } from "./types.ts";

export function buy(state: GameState, id: UpgradeId): BuyResult {
  const row = upgrades[id];
  if ("requires" in row && state.upgrades[row.requires] < 1) {
    return { ok: false, reason: "locked", state };
  }
  if (state.upgrades[id] >= row.max || (row.effect.kind === "bed" && state.beds.length >= beds.max)) {
    return { ok: false, reason: "maxed", state };
  }
  const cost = costCents(id, state.upgrades[id]);
  if (state.moneyCents < cost) {
    return { ok: false, reason: "unaffordable", state };
  }
  return { ok: true, state: grant(state, id, cost) };
}

function grant(state: GameState, id: UpgradeId, cost: number): GameState {
  const next: GameState = {
    ...state,
    moneyCents: state.moneyCents - cost,
    upgrades: { ...state.upgrades, [id]: state.upgrades[id] + 1 },
  };
  const effect = upgrades[id].effect;
  if (effect.kind === "bed") {
    return {
      ...next,
      beds: [...state.beds, { crop: bestUnlockedCrop(state), progressMs: 0 }],
    };
  }
  if (effect.kind === "hens") {
    return { ...next, hens: state.hens + 1 };
  }
  return next;
}

export function bestUnlockedCrop(state: GameState): CropId {
  let best: CropId = "beans";
  let bestRate = cropRate(crops.beans);
  for (const id of cropIds) {
    if (!cropUnlocked(state, id)) {
      continue;
    }
    const rate = cropRate(crops[id]);
    if (rate > bestRate) {
      best = id;
      bestRate = rate;
    }
  }
  return best;
}

function cropRate(crop: { yield: number; priceCents: number; growMs: number }): number {
  return (crop.yield * crop.priceCents) / crop.growMs;
}

function cropUnlocked(state: GameState, crop: CropId): boolean {
  if (crop === "beans") {
    return true;
  }
  return state.upgrades[crop] >= 1;
}

export function offlineCapHours(state: GameState): number {
  return 2 + state.upgrades.cellar;
}

export function setBedCrop(state: GameState, bed: number, crop: CropId): GameState {
  const current = state.beds[bed];
  if (current === undefined || current.crop === crop || !cropUnlocked(state, crop)) {
    return state;
  }
  return {
    ...state,
    beds: state.beds.map((entry, index) => (index === bed ? { crop, progressMs: 0 } : entry)),
  };
}
