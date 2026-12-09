import { standRush } from "./content.ts";
import { mix } from "./eggHunt.ts";
import { incomeCentsPerMinute } from "./rates.ts";
import type { GameState, MiniGameOffer, RushCustomer, StandGood } from "./types.ts";

export function unlockedGoods(state: GameState): StandGood[] {
  const goods: StandGood[] = ["beans", "eggs"];
  if (state.upgrades.corn >= 1) {
    goods.push("corn");
  }
  if (state.upgrades.squash >= 1) {
    goods.push("squash");
  }
  return goods;
}

export function customersForSeed(seed: number, goods: readonly StandGood[]): RushCustomer[] {
  const customers: RushCustomer[] = [];
  if (goods.length === 0) {
    return customers;
  }
  for (let i = 0; i < standRush.customerCount; i += 1) {
    const want = goods[mix(seed + i * 17) % goods.length] ?? goods[0];
    if (want === undefined) {
      return customers;
    }
    customers.push({ id: i, want, arriveMs: i * standRush.arriveEveryMs });
  }
  return customers;
}

export function currentRushCustomer(
  offer: Extract<MiniGameOffer, { phase: "rushing" }>,
): RushCustomer | undefined {
  let current: RushCustomer | undefined;
  for (const customer of offer.customers) {
    if (customer.arriveMs > offer.elapsedMs) {
      continue;
    }
    if (offer.served.includes(customer.id) || offer.missed.includes(customer.id)) {
      continue;
    }
    if (current === undefined || customer.id < current.id) {
      current = customer;
    }
  }
  return current;
}

export function fullClearCents(state: GameState): number {
  const scaled = Math.round((incomeCentsPerMinute(state) * standRush.rewardMs) / 60_000);
  return Math.max(standRush.minRewardCents, scaled);
}

export function standRushReward(state: GameState, served: number, bestStreak: number): number {
  if (served <= 0) {
    return 0;
  }
  const full = fullClearCents(state);
  const perServe = Math.floor(full / standRush.customerCount);
  const bonus = bestStreak === standRush.customerCount ? Math.floor(full / 10) : 0;
  return perServe * served + bonus;
}
