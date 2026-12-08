import type { crops, upgrades } from "./content.ts";

export type CropId = keyof typeof crops;
export type UpgradeId = keyof typeof upgrades;
export type Pantry = Record<CropId, number>;
export type Bed = { crop: CropId; progressMs: number };
export type GameState = {
  moneyCents: number;
  pantry: Pantry;
  eggs: number;
  eggProgressMs: number;
  beds: readonly Bed[];
  hens: number;
  customerProgressMs: number;
  stepRemainderMs: number;
  seasonClock: number;
  upgrades: Record<UpgradeId, number>;
};

export type BuyReason = "unaffordable" | "maxed" | "locked";
export type BuyResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: BuyReason; state: GameState };
