import { expect, test } from "vitest";
import type { UpgradeId } from "./index.ts";
import {
  clock,
  designTimeline,
  greedyBalanceLines,
  greedyStateAt,
  matchDesign,
  miniGameBalanceLines,
  offlineStay,
  percentOff,
  runCasual,
  runGreedy,
} from "./playtestSession.ts";

const halfHour = 30 * 60;
const squashTarget = 43 * 60;

function purchaseSec(purchases: readonly { sec: number; id: UpgradeId }[], id: UpgradeId): number | undefined {
  return purchases.find((purchase) => purchase.id === id)?.sec;
}

function gaps(times: readonly number[]): number[] {
  const found: number[] = [];
  for (let i = 1; i < times.length; i += 1) {
    const current = times[i];
    const previous = times[i - 1];
    if (current === undefined || previous === undefined) continue;
    found.push(current - previous);
  }
  return found;
}

test("two hens lay two eggs in the first minute", () => {
  const quiet = runCasual(60, "none");
  expect(quiet.laidEggs).toBe(2);
  expect(quiet.huntEggs).toBe(0);
});

test("the greedy buyer stays within 15 percent of the design timeline", () => {
  const session = runGreedy(50 * 60);
  const hits = matchDesign(session.purchases);
  expect(hits.map((hit) => hit.designSec)).toEqual(designTimeline.map((row) => row.sec));
  for (const hit of hits) {
    expect(hit.actualSec, `${hit.id} ${clock(hit.designSec)}`).toEqual(expect.any(Number));
    const actual = hit.actualSec ?? 0;
    expect(Math.abs(percentOff(actual, hit.designSec)), `${hit.id} ${clock(actual)}`).toBeLessThanOrEqual(15);
  }
  const first = session.purchases[0];
  expect(first?.id).toBe("bed");
  expect(first?.sec).toBeLessThanOrEqual(75);
  const early = session.purchases.filter((purchase) => purchase.sec <= halfHour).map((purchase) => purchase.sec);
  const between = gaps(early).sort((a, b) => a - b);
  const median = between[Math.floor(between.length / 2)];
  expect(median).toBeGreaterThanOrEqual(60);
  expect(median).toBeLessThanOrEqual(90);
  expect(Math.max(...between)).toBeLessThanOrEqual(Math.round(90 * 1.15));
  const squash = purchaseSec(session.purchases, "squash");
  expect(squash).toEqual(expect.any(Number));
  expect(Math.abs(percentOff(squash ?? 0, squashTarget))).toBeLessThanOrEqual(15);
  for (const line of greedyBalanceLines()) {
    expect(line).not.toContain("missing");
  }
});

test("a casual player can buy on most looks and the egg hunt stays a bonus", () => {
  const quiet = runCasual(halfHour, "none");
  const half = runCasual(halfHour, "half");
  const every = runCasual(halfHour, "all");
  expect(half.windows).toBeGreaterThanOrEqual(20);
  expect(half.affordableWindows / half.windows).toBeGreaterThanOrEqual(0.9);
  expect(half.huntsOffered).toBeGreaterThanOrEqual(4);
  expect(half.huntsTapped).toBeGreaterThan(0);
  expect(half.huntsTapped).toBeLessThan(half.huntsOffered);
  const quietCorn = purchaseSec(quiet.purchases, "corn");
  const halfCorn = purchaseSec(half.purchases, "corn");
  expect(quietCorn).toEqual(expect.any(Number));
  expect(halfCorn).toBeGreaterThanOrEqual(Math.floor((quietCorn ?? 0) * 0.85));
  expect(every.huntEggs).toBeGreaterThan(half.huntEggs);
  expect(half.rushCents).toBeGreaterThan(0);
  expect(half.rushCents).toBeLessThan(every.rushCents);
  expect(every.huntEggs).toBeLessThan(every.laidEggs);
  expect(every.state.moneyCents).toBeLessThan(quiet.state.moneyCents * 2);
  expect(every.choresDone).toBeGreaterThan(0);
  expect(quiet.choresDone).toBe(0);
  expect(every.offers[0]).toBe("egg_hunt");
  expect(every.offers).toContain("stand_rush");
  for (let i = 1; i < every.offers.length; i += 1) {
    expect(every.offers[i]).not.toBe(every.offers[i - 1]);
  }
  expect(every.rushCents).toBeGreaterThan(0);
  expect(miniGameBalanceLines()).toEqual([
    "quietMoneyCents\t5596",
    "eagerMoneyCents\t7524",
    "eagerToQuiet\t1.345",
    "incomeRatio\t1.304",
    "offers\t4",
    "eggHunts\t2",
    "standRushes\t2",
    "rushCents\t22192",
    "choresDone\t11",
    "choreCents\t40229",
    "rewardMs\t64500",
    "choreRewardMs\t28000",
    "startingFullClearCents\t1290",
  ]);
});

test("offline payouts stay generous without unlocking two content gates", () => {
  const leaves = [0, 10 * 60, 30 * 60];
  const away = [1, 8, 24];
  for (const leaveSec of leaves) {
    const hour = offlineStay(leaveSec, 1);
    const day = offlineStay(leaveSec, 24);
    const work = offlineStay(leaveSec, 8);
    expect(hour.payoutCents).toBeGreaterThan(0);
    expect(hour.nextCostCents).toEqual(expect.any(Number));
    expect(hour.payoutCents).toBeGreaterThanOrEqual(hour.nextCostCents ?? 0);
    expect(work.payoutCents).toBe(day.payoutCents);
    expect(hour.payoutCents).toBeLessThan(work.payoutCents);
    for (const hours of away) {
      expect(offlineStay(leaveSec, hours).newGates.length).toBeLessThanOrEqual(1);
    }
  }
  expect(offlineStay(10 * 60, 1).payoutCents).toBe(22_800);
  expect(offlineStay(10 * 60, 8).payoutCents).toBe(47_800);
  expect(offlineStay(30 * 60, 1).payoutCents).toBe(85_725);
  expect(greedyStateAt(10 * 60).upgrades.corn).toBe(0);
  expect(greedyStateAt(30 * 60).upgrades.sawmill).toBe(1);
});
