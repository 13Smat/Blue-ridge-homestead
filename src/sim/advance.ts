import { cropIds, crops, customers, eggs, pantry, season, upgrades } from "./content.ts";
import { rushActive } from "./season.ts";
import type { Bed, GameState } from "./types.ts";
import { bestUnlockedCrop } from "./upgrades.ts";

const stepMs = 1000;
const goods = { eggs, ...crops };
const goodIds = ["eggs", ...cropIds] as const;

type GoodId = (typeof goodIds)[number];

export function advance(state: GameState, seconds: number): GameState {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return state;
  }
  const totalMs = Math.round(seconds * 1000) + state.stepRemainderMs;
  let next = state;
  for (let i = 0; i < Math.floor(totalMs / stepMs); i++) {
    next = step(next);
  }
  return { ...next, stepRemainderMs: totalMs % stepMs };
}

function step(state: GameState): GameState {
  const stock = { ...state.pantry, eggs: state.eggs };
  const soil = state.upgrades.soil;
  const nest = state.upgrades.nest;
  const traffic = state.upgrades.traffic;
  const sign = state.upgrades.sign;
  const runnerOwned = state.upgrades.runner >= 1;
  const cap = pantry.cap * (state.upgrades.sawmill >= 1 ? upgrades.sawmill.effect.capMultiplier : 1);
  const cropGain = Math.round((stepMs * (100 + upgrades.soil.effect.percent * soil)) / 100);
  const eggGain = Math.round((state.hens * stepMs * (100 + upgrades.nest.effect.percent * nest)) / 100);
  const trafficParts = 100 / upgrades.traffic.effect.percent;
  const runnerNumerator = runnerOwned
    ? upgrades.runner.effect.rateNumerator
    : upgrades.runner.effect.rateDenominator;
  const rush = rushActive(state.seasonClock) ? season.rushCustomerRate : 1;
  const customerGain = Math.round(
    (stepMs * (trafficParts + traffic) * runnerNumerator * rush) /
      (trafficParts * upgrades.runner.effect.rateDenominator),
  );
  const signParts = 100 / upgrades.sign.effect.percent;

  const beds: Bed[] = [];
  for (const bed of state.beds) {
    const crop = crops[bed.crop];
    let progressMs = bed.progressMs + cropGain;
    while (progressMs >= crop.growMs) {
      progressMs -= crop.growMs;
      const room = cap - cropIds.reduce((total, id) => total + stock[id], 0);
      stock[bed.crop] += Math.min(crop.yield, Math.max(0, room));
    }
    beds.push({ crop: bed.crop, progressMs });
  }

  const eggProgressMs = state.eggProgressMs + eggGain;
  stock.eggs += Math.floor(eggProgressMs / eggs.layMs);

  let moneyCents = state.moneyCents;
  let customerProgressMs = state.customerProgressMs + customerGain;
  while (customerProgressMs >= customers.intervalMs) {
    customerProgressMs -= customers.intervalMs;
    for (let item = 0; item < customers.basket; item++) {
      const pick = priciest(stock);
      if (pick === undefined) {
        break;
      }
      stock[pick] -= 1;
      moneyCents += Math.round((goods[pick].priceCents * (signParts + sign)) / signParts);
    }
  }

  let planted = beds;
  if (runnerOwned) {
    const crop = bestUnlockedCrop(state);
    planted = beds.map((bed) => (bed.crop === crop ? bed : { crop, progressMs: 0 }));
  }
  const { eggs: eggCount, ...cropStock } = stock;
  return {
    ...state,
    moneyCents,
    pantry: cropStock,
    eggs: eggCount,
    eggProgressMs: eggProgressMs % eggs.layMs,
    beds: planted,
    customerProgressMs,
    seasonClock: state.seasonClock + stepMs,
  };
}

function priciest(stock: Record<GoodId, number>): GoodId | undefined {
  let pick: GoodId | undefined;
  for (const id of goodIds) {
    if (stock[id] >= 1 && (pick === undefined || goods[id].priceCents > goods[pick].priceCents)) {
      pick = id;
    }
  }
  return pick;
}
