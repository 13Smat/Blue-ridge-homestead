import type { TrailMapSceneModel } from "../scene/index.ts";
import { buy, costCents, cropIds, crops, pantry, setBedCrop, upgrades } from "../sim/index.ts";
import type { BuyReason, GameState, UpgradeId } from "../sim/index.ts";

export type ShopOffer = {
  readonly id: UpgradeId;
  readonly name: string;
  readonly effect: string;
  readonly level: number;
  readonly max: number;
  readonly costLabel: string;
  readonly reason: BuyReason | "ready";
  readonly disabled: boolean;
};

const shopCopy = {
  bed: { name: "New garden bed", effect: "+1 bed" },
  traffic: { name: "Parkway Traffic", effect: "+25% customers" },
  hens: { name: "More Hens", effect: "+1 hen" },
  soil: { name: "Rich Soil", effect: "+15% crop speed" },
  nest: { name: "Nest Boxes", effect: "+20% egg rate" },
  cellar: { name: "Root Cellar", effect: "+1 hour offline" },
  sign: { name: "Hand-painted Sign", effect: "+25% sale price" },
  corn: { name: "Corn", effect: "Unlock corn" },
  sawmill: { name: "Sawmill", effect: "Pantry cap x2" },
  runner: { name: "Crate Runner", effect: "+20% customers, replant best crop" },
  squash: { name: "Squash", effect: "Unlock squash" },
} as const satisfies Record<UpgradeId, { readonly name: string; readonly effect: string }>;

const shopOrder = [
  "bed",
  "traffic",
  "hens",
  "soil",
  "nest",
  "cellar",
  "sign",
  "corn",
  "sawmill",
  "runner",
  "squash",
] as const satisfies readonly UpgradeId[];

export function formatMoney(cents: number): string {
  const truncated = Math.trunc(cents);
  const negative = truncated < 0;
  const amount = Math.abs(truncated);
  const dollars = Math.floor(amount / 100);
  const remainder = amount % 100;
  const body = remainder === 0 ? `$${dollars}` : `$${dollars}.${remainder.toString().padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}

export function sceneModelFromState(state: GameState): TrailMapSceneModel {
  return {
    beds: state.beds.map((bed) => ({
      crop: bed.crop,
      progressMs: bed.progressMs,
      growMs: crops[bed.crop].growMs,
    })),
    hasSawmill: state.upgrades.sawmill >= 1,
    henCount: state.hens,
    cash: Math.floor(state.moneyCents / 100),
    carsOnRoad: 1 + Math.min(3, Math.floor(state.upgrades.traffic / 2)),
    carsAtStand: state.eggs + pantryCount(state) > 0 ? 1 : 0,
    pantry: state.pantry,
    eggs: state.eggs,
  };
}

export function pantryLabel(state: GameState): string {
  const multiplier = state.upgrades.sawmill >= 1 ? upgrades.sawmill.effect.capMultiplier : 1;
  return `Pantry ${pantryCount(state)}/${pantry.cap * multiplier}`;
}

export function shopRows(state: GameState): readonly ShopOffer[] {
  return shopOrder.map((id) => {
    const result = buy(state, id);
    const reason = result.ok ? "ready" : result.reason;
    const level = state.upgrades[id];
    return {
      id,
      name: shopCopy[id].name,
      effect: shopCopy[id].effect,
      level,
      max: upgrades[id].max,
      costLabel: reason === "maxed" ? "Maxed" : formatMoney(costCents(id, level)),
      reason,
      disabled: !result.ok,
    };
  });
}

export function selectBed(state: GameState, index: number): GameState {
  const bed = state.beds[index];
  if (bed === undefined) {
    return state;
  }
  const unlocked = cropIds.filter((id) => id === "beans" || state.upgrades[id] >= 1);
  const at = unlocked.indexOf(bed.crop);
  const next = unlocked[(at + 1) % unlocked.length];
  if (next === undefined || next === bed.crop) {
    return state;
  }
  return setBedCrop(state, index, next);
}

export function purchase(state: GameState, id: UpgradeId): GameState {
  return buy(state, id).state;
}

function pantryCount(state: GameState): number {
  return cropIds.reduce((total, id) => total + state.pantry[id], 0);
}
