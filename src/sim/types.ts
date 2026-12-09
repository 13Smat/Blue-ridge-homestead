import type { crops, upgrades } from "./content.ts";

export type CropId = keyof typeof crops;
export type UpgradeId = keyof typeof upgrades;
export type Pantry = Record<CropId, number>;
export type Bed = { crop: CropId; progressMs: number };

export type EggSpot = {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly appearMs: number;
  readonly golden: boolean;
};

export type EggHunt =
  | { readonly phase: "charging"; readonly elapsedMs: number; readonly gapMs: number; readonly seed: number }
  | { readonly phase: "ready"; readonly seed: number }
  | {
      readonly phase: "hunting";
      readonly elapsedMs: number;
      readonly seed: number;
      readonly spots: readonly EggSpot[];
      readonly tapped: readonly number[];
    };

export type HuntEvent =
  | { readonly kind: "started"; readonly id: number }
  | {
      readonly kind: "ended";
      readonly id: number;
      readonly eggs: number;
      readonly golden: number;
      readonly reward: number;
    };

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
  eggHunt: EggHunt;
};

export type BuyReason = "unaffordable" | "maxed" | "locked";
export type BuyResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: BuyReason; state: GameState };
