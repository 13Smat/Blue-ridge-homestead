import { eggHunt, eggs, upgrades } from "./content.ts";
import type { EggSpot, GameState } from "./types.ts";

type LegacyEggHunt =
  | { readonly phase: "charging"; readonly elapsedMs: number; readonly gapMs: number; readonly seed: number }
  | { readonly phase: "ready"; readonly seed: number }
  | {
      readonly phase: "hunting";
      readonly elapsedMs: number;
      readonly seed: number;
      readonly spots: readonly EggSpot[];
      readonly tapped: readonly number[];
    };

export function mix(seed: number): number {
  let x = Math.trunc(seed) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

export function gapForSeed(seed: number): number {
  const span = eggHunt.maxGapMs - eggHunt.minGapMs;
  return eggHunt.minGapMs + (mix(seed) % (span + 1));
}

export function clutchReward(state: GameState): number {
  const factor = 100 + upgrades.nest.effect.percent * state.upgrades.nest;
  const lump = Math.floor((state.hens * factor * eggHunt.rewardMs) / (100 * eggs.layMs));
  return Math.max(eggHunt.minRewardEggs, lump);
}

export function spotsForSeed(seed: number): EggSpot[] {
  const goldenId = mix(seed) % eggHunt.spotCount;
  const spots: EggSpot[] = [];
  for (let i = 0; i < eggHunt.spotCount; i += 1) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    spots.push({
      id: i,
      x: 80 + col * 300 + (mix(seed + i * 17) % 80),
      y: 140 + row * 460 + (mix(seed + i * 17 + 1) % 60),
      appearMs: i * eggHunt.appearEveryMs,
      golden: i === goldenId,
    });
  }
  return spots;
}

export function readLegacyEggHunt(value: unknown): LegacyEggHunt | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  if (value.phase === "charging") {
    return readCharging(value);
  }
  if (value.phase === "ready") {
    return readReady(value);
  }
  if (value.phase === "hunting") {
    return readHunting(value);
  }
  return undefined;
}

export function readEggSpots(value: unknown): readonly EggSpot[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const spots: EggSpot[] = [];
  for (const entry of value) {
    const spot = readSpot(entry);
    if (spot === undefined) {
      return undefined;
    }
    spots.push(spot);
  }
  return spots;
}

export function readIdList(value: unknown): readonly number[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const ids: number[] = [];
  for (const entry of value) {
    if (!isFiniteNumber(entry)) {
      return undefined;
    }
    ids.push(entry);
  }
  return ids;
}

function readCharging(value: Record<string, unknown>): LegacyEggHunt | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const gapMs = readGap(value.gapMs);
  const seed = readSeed(value.seed);
  if (elapsedMs === undefined || gapMs === undefined || seed === undefined) {
    return undefined;
  }
  return { phase: "charging", elapsedMs, gapMs, seed };
}

function readReady(value: Record<string, unknown>): LegacyEggHunt | undefined {
  const seed = readSeed(value.seed);
  if (seed === undefined) {
    return undefined;
  }
  return { phase: "ready", seed };
}

function readHunting(value: Record<string, unknown>): LegacyEggHunt | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const seed = readSeed(value.seed);
  const spots = readEggSpots(value.spots);
  const tapped = readIdList(value.tapped);
  if (elapsedMs === undefined || seed === undefined || spots === undefined || tapped === undefined) {
    return undefined;
  }
  return {
    phase: "hunting",
    elapsedMs: Math.min(elapsedMs, eggHunt.durationMs),
    seed,
    spots,
    tapped,
  };
}

function readSpot(value: unknown): EggSpot | undefined {
  if (!isRecord(value) || typeof value.golden !== "boolean") {
    return undefined;
  }
  const id = readSeed(value.id);
  const appearMs = readElapsed(value.appearMs);
  if (id === undefined || !isFiniteNumber(value.x) || !isFiniteNumber(value.y) || appearMs === undefined) {
    return undefined;
  }
  return { id, x: value.x, y: value.y, appearMs, golden: value.golden };
}

function readGap(value: unknown): number | undefined {
  if (!isFiniteNumber(value) || value < eggHunt.minGapMs || value > eggHunt.maxGapMs) {
    return undefined;
  }
  return value;
}

function readElapsed(value: unknown): number | undefined {
  if (!isFiniteNumber(value) || value < 0) {
    return undefined;
  }
  return value;
}

function readSeed(value: unknown): number | undefined {
  if (!isFiniteNumber(value)) {
    return undefined;
  }
  return Math.trunc(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
