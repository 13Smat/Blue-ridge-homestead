function roundedCents(baseCents: number, growth: number, level: number): number {
  return Math.round((baseCents / 100) * growth ** level) * 100;
}

type Effect =
  | { kind: "bed" }
  | { kind: "traffic"; percent: number }
  | { kind: "hens" }
  | { kind: "soil"; percent: number }
  | { kind: "nest"; percent: number }
  | { kind: "cellar" }
  | { kind: "sign"; percent: number }
  | { kind: "crop"; crop: "corn" | "squash" }
  | { kind: "sawmill"; capMultiplier: number }
  | { kind: "runner"; rateNumerator: number; rateDenominator: number };

function withLadder<
  const T extends {
    baseCents: number;
    growth: number;
    max: number;
    effect: Effect;
    requires?: string;
  },
>(spec: T) {
  return {
    ...spec,
    ladder: Array.from({ length: spec.max }, (_, level) =>
      roundedCents(spec.baseCents, spec.growth, level),
    ),
  };
}

export const crops = {
  beans: { growMs: 20_000, yield: 2, priceCents: 100, unlockCents: 0 },
  corn: { growMs: 40_000, yield: 5, priceCents: 150, unlockCents: 7_500 },
  squash: { growMs: 60_000, yield: 9, priceCents: 200, unlockCents: 32_000 },
} as const;

export const cropIds = ["beans", "corn", "squash"] as const satisfies readonly (keyof typeof crops)[];

export const eggs = { priceCents: 300, layMs: 60_000 } as const;
export const pantry = { cap: 60 } as const;
export const customers = { intervalMs: 6_000, basket: 2 } as const;

export const season = {
  dayMs: 30 * 60 * 1000,
  rushStartMs: 20 * 60 * 1000,
  rushEndMs: 25 * 60 * 1000,
  rushCustomerRate: 2,
} as const;

export const eggHunt = {
  minGapMs: 5 * 60 * 1000,
  maxGapMs: 8 * 60 * 1000,
  durationMs: 20_000,
  rewardMs: 150_000,
  spotCount: 6,
  appearEveryMs: 2_800,
  goldenBonusEggs: 1,
  minRewardEggs: 1,
} as const;

export const standRush = {
  durationMs: 20_000,
  customerCount: 5,
  arriveEveryMs: 3_500,
  rewardMs: 64_500,
  minRewardCents: 100,
} as const;

export const chores = {
  minGapMs: 90_000,
  maxGapMs: 180_000,
  expireMs: 45_000,
  quietMs: 45_000,
  rewardMs: 28_000,
  minRewardCents: 100,
  harvestMinPicks: 5,
  harvestMaxPicks: 8,
  eggCount: 4,
  feedBeatMs: 700,
} as const;

export const beds = { max: 6 } as const;
export const start = { hens: 2, bedCount: 1, crop: "beans" } as const satisfies {
  hens: number;
  bedCount: number;
  crop: keyof typeof crops;
};

export const upgrades = {
  bed: withLadder({
    baseCents: 1_000,
    growth: 2,
    max: 5,
    effect: { kind: "bed" },
  }),
  traffic: withLadder({
    baseCents: 2_000,
    growth: 1.6,
    max: 8,
    effect: { kind: "traffic", percent: 25 },
  }),
  hens: withLadder({
    baseCents: 2_500,
    growth: 1.6,
    max: 6,
    effect: { kind: "hens" },
  }),
  soil: withLadder({
    baseCents: 3_000,
    growth: 1.65,
    max: 6,
    effect: { kind: "soil", percent: 15 },
  }),
  nest: withLadder({
    baseCents: 4_500,
    growth: 1.8,
    max: 5,
    effect: { kind: "nest", percent: 20 },
  }),
  cellar: withLadder({
    baseCents: 6_000,
    growth: 2,
    max: 3,
    effect: { kind: "cellar" },
  }),
  sign: withLadder({
    baseCents: 7_000,
    growth: 2,
    max: 4,
    effect: { kind: "sign", percent: 25 },
  }),
  corn: withLadder({
    baseCents: 7_500,
    growth: 1,
    max: 1,
    effect: { kind: "crop", crop: "corn" },
  }),
  sawmill: withLadder({
    baseCents: 15_000,
    growth: 1,
    max: 1,
    effect: { kind: "sawmill", capMultiplier: 2 },
  }),
  runner: withLadder({
    baseCents: 12_000,
    growth: 1,
    max: 1,
    effect: { kind: "runner", rateNumerator: 6, rateDenominator: 5 },
    requires: "sawmill",
  }),
  squash: withLadder({
    baseCents: 32_000,
    growth: 1,
    max: 1,
    effect: { kind: "crop", crop: "squash" },
    requires: "sawmill",
  }),
};

export function costCents(id: keyof typeof upgrades, level: number): number {
  const row = upgrades[id];
  return roundedCents(row.baseCents, row.growth, level);
}
