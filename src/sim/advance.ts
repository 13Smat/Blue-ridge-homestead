import { cropIds, crops, customers, eggs, pantry } from "./content.ts";
import type { Bed, GameState } from "./types.ts";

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

  const beds: Bed[] = [];
  for (const bed of state.beds) {
    const crop = crops[bed.crop];
    let progressMs = bed.progressMs + stepMs;
    while (progressMs >= crop.growMs) {
      progressMs -= crop.growMs;
      const room = pantry.cap - cropIds.reduce((total, id) => total + stock[id], 0);
      stock[bed.crop] += Math.min(crop.yield, Math.max(0, room));
    }
    beds.push({ crop: bed.crop, progressMs });
  }

  const eggProgressMs = state.eggProgressMs + state.hens * stepMs;
  stock.eggs += Math.floor(eggProgressMs / eggs.layMs);

  let moneyCents = state.moneyCents;
  let customerProgressMs = state.customerProgressMs + stepMs;
  while (customerProgressMs >= customers.intervalMs) {
    customerProgressMs -= customers.intervalMs;
    for (let item = 0; item < customers.basket; item++) {
      const pick = priciest(stock);
      if (pick === undefined) {
        break;
      }
      stock[pick] -= 1;
      moneyCents += goods[pick].priceCents;
    }
  }

  const { eggs: eggCount, ...cropStock } = stock;
  return {
    ...state,
    moneyCents,
    pantry: cropStock,
    eggs: eggCount,
    eggProgressMs: eggProgressMs % eggs.layMs,
    beds,
    customerProgressMs,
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
