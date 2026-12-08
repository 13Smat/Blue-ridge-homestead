import { crops, customers, eggs, season, upgrades } from "./content.ts";
import { rushActive } from "./season.ts";
import type { GameState } from "./types.ts";

const minuteMs = 60_000;

export function incomeCentsPerMinute(state: GameState): number {
  const soilFactor = (100 + upgrades.soil.effect.percent * state.upgrades.soil) / 100;
  const nestFactor = (100 + upgrades.nest.effect.percent * state.upgrades.nest) / 100;
  const signParts = 100 / upgrades.sign.effect.percent;
  const signLevel = state.upgrades.sign;
  const trafficParts = 100 / upgrades.traffic.effect.percent;
  const runnerOwned = state.upgrades.runner >= 1;
  const customerFactor =
    ((trafficParts + state.upgrades.traffic) / trafficParts) *
    ((runnerOwned ? upgrades.runner.effect.rateNumerator : upgrades.runner.effect.rateDenominator) /
      upgrades.runner.effect.rateDenominator);
  const rush = rushActive(state.seasonClock) ? season.rushCustomerRate : 1;
  const demandPerMinute = (minuteMs / customers.intervalMs) * customerFactor * customers.basket * rush;
  const price = (cents: number): number => Math.round((cents * (signParts + signLevel)) / signParts);
  const supply = {
    eggs: (state.hens * nestFactor * minuteMs) / eggs.layMs,
    squash: 0,
    corn: 0,
    beans: 0,
  };
  for (const bed of state.beds) {
    const crop = crops[bed.crop];
    supply[bed.crop] += (minuteMs / crop.growMs) * soilFactor * crop.yield;
  }

  let remaining = demandPerMinute;
  let total = 0;
  for (const id of ["eggs", "squash", "corn", "beans"] as const) {
    const sold = Math.min(supply[id], Math.max(0, remaining));
    total += sold * price(id === "eggs" ? eggs.priceCents : crops[id].priceCents);
    remaining -= sold;
  }
  return Math.round(total);
}
