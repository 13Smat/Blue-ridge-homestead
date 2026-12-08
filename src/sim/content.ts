export const crops = {
  beans: { growMs: 20_000, yield: 2, priceCents: 100, unlockCents: 0 },
  corn: { growMs: 40_000, yield: 5, priceCents: 150, unlockCents: 7_500 },
  squash: { growMs: 60_000, yield: 9, priceCents: 200, unlockCents: 32_000 },
} as const;

export const cropIds = ["beans", "corn", "squash"] as const satisfies readonly (keyof typeof crops)[];

export const eggs = { priceCents: 300, layMs: 60_000 } as const;
export const pantry = { cap: 60 } as const;
export const customers = { intervalMs: 6_000, basket: 2 } as const;
export const beds = { max: 6 } as const;
export const start = { hens: 2, bedCount: 1, crop: "beans" } as const satisfies {
  hens: number;
  bedCount: number;
  crop: keyof typeof crops;
};

export const upgrades = {
  bed: { baseCents: 1_000, growth: 2, max: 5 },
  traffic: { baseCents: 2_000, growth: 1.6, max: 8 },
  hens: { baseCents: 2_500, growth: 1.6, max: 6 },
  soil: { baseCents: 3_000, growth: 1.65, max: 6 },
  nest: { baseCents: 4_500, growth: 1.8, max: 5 },
  cellar: { baseCents: 6_000, growth: 2, max: 3 },
  sign: { baseCents: 7_000, growth: 2, max: 4 },
  corn: { baseCents: 7_500, growth: 1, max: 1 },
  sawmill: { baseCents: 15_000, growth: 1, max: 1 },
  runner: { baseCents: 12_000, growth: 1, max: 1 },
  squash: { baseCents: 32_000, growth: 1, max: 1 },
} as const;
