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

export type MiniGameId = "egg_hunt" | "stand_rush";

export type StandGood = "beans" | "eggs" | "corn" | "squash";

export type RushCustomer = {
  readonly id: number;
  readonly want: StandGood;
  readonly arriveMs: number;
};

export type MiniGameOffer =
  | {
      readonly phase: "charging";
      readonly elapsedMs: number;
      readonly gapMs: number;
      readonly next: MiniGameId;
      readonly id: number;
    }
  | { readonly phase: "ready"; readonly game: MiniGameId; readonly id: number; readonly seed: number }
  | {
      readonly phase: "hunting";
      readonly id: number;
      readonly seed: number;
      readonly elapsedMs: number;
      readonly spots: readonly EggSpot[];
      readonly tapped: readonly number[];
    }
  | {
      readonly phase: "rushing";
      readonly id: number;
      readonly seed: number;
      readonly elapsedMs: number;
      readonly customers: readonly RushCustomer[];
      readonly served: readonly number[];
      readonly missed: readonly number[];
      readonly streak: number;
      readonly bestStreak: number;
    };

export type MiniGames = {
  readonly offer: MiniGameOffer;
  readonly eggSeed: number;
  readonly rushSeed: number;
};

export type ChoreId = "harvest" | "feed";

export type ChoreOffer =
  | {
      readonly phase: "charging";
      readonly elapsedMs: number;
      readonly gapMs: number;
      readonly next: ChoreId;
      readonly id: number;
    }
  | {
      readonly phase: "offered";
      readonly chore: "harvest";
      readonly id: number;
      readonly seed: number;
      readonly elapsedMs: number;
      readonly rewardCents: number;
      readonly plantCount: number;
    }
  | {
      readonly phase: "offered";
      readonly chore: "feed";
      readonly id: number;
      readonly seed: number;
      readonly elapsedMs: number;
      readonly rewardCents: number;
      readonly eggCount: number;
    }
  | {
      readonly phase: "harvesting";
      readonly id: number;
      readonly seed: number;
      readonly elapsedMs: number;
      readonly rewardCents: number;
      readonly plantCount: number;
      readonly picked: readonly number[];
      readonly paidCents: number;
    }
  | {
      readonly phase: "feeding";
      readonly id: number;
      readonly seed: number;
      readonly elapsedMs: number;
      readonly rewardCents: number;
      readonly eggCount: number;
      readonly gathered: readonly number[];
      readonly paidCents: number;
    };

export type Chores = {
  readonly seed: number;
  readonly offer: ChoreOffer;
};

export type ChoreEvent = {
  readonly kind: "offered" | "started" | "completed" | "expired";
  readonly id: number;
  readonly chore: ChoreId;
  readonly reward: number;
};

export type MiniGameEvent =
  | { readonly kind: "started"; readonly id: number; readonly game: MiniGameId }
  | {
      readonly kind: "ended";
      readonly id: number;
      readonly game: "egg_hunt";
      readonly eggs: number;
      readonly golden: number;
      readonly reward: number;
    }
  | {
      readonly kind: "ended";
      readonly id: number;
      readonly game: "stand_rush";
      readonly served: number;
      readonly streak: number;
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
  miniGames: MiniGames;
  chores: Chores;
};

export type BuyReason = "unaffordable" | "maxed" | "locked";
export type BuyResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: BuyReason; state: GameState };
