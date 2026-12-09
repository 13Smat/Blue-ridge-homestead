import { eggHunt, eggs, upgrades } from "./content.ts";
import type { EggHunt, EggSpot, GameState, HuntEvent } from "./types.ts";

export function gapForSeed(seed: number): number {
  const span = eggHunt.maxGapMs - eggHunt.minGapMs;
  return eggHunt.minGapMs + (mix(seed) % (span + 1));
}

export function initialEggHunt(): EggHunt {
  return { phase: "charging", elapsedMs: 0, gapMs: gapForSeed(1), seed: 1 };
}

export function clutchReward(state: GameState): number {
  const factor = 100 + upgrades.nest.effect.percent * state.upgrades.nest;
  const lump = Math.floor((state.hens * factor * eggHunt.rewardMs) / (100 * eggs.layMs));
  return Math.max(eggHunt.minRewardEggs, lump);
}

export function tickEggHunt(state: GameState, elapsedMs: number): { state: GameState; event: HuntEvent | null } {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return { state, event: null };
  }
  const hunt = state.eggHunt;
  if (hunt.phase === "ready") {
    return { state, event: null };
  }
  if (hunt.phase === "charging") {
    const elapsed = hunt.elapsedMs + elapsedMs;
    if (elapsed < hunt.gapMs) {
      return { state: { ...state, eggHunt: { ...hunt, elapsedMs: elapsed } }, event: null };
    }
    return { state: { ...state, eggHunt: { phase: "ready", seed: hunt.seed } }, event: null };
  }
  const elapsed = Math.min(hunt.elapsedMs + elapsedMs, eggHunt.durationMs);
  if (elapsed < eggHunt.durationMs) {
    return { state: { ...state, eggHunt: { ...hunt, elapsedMs: elapsed } }, event: null };
  }
  return finishHunt(state, hunt);
}

export function openEggHunt(state: GameState): { state: GameState; event: HuntEvent | null } {
  const hunt = state.eggHunt;
  if (hunt.phase !== "ready") {
    return { state, event: null };
  }
  return {
    state: {
      ...state,
      eggHunt: {
        phase: "hunting",
        elapsedMs: 0,
        seed: hunt.seed,
        spots: spotsForSeed(hunt.seed),
        tapped: [],
      },
    },
    event: { kind: "started", id: hunt.seed },
  };
}

export function tapEgg(state: GameState, spotId: number): GameState {
  const hunt = state.eggHunt;
  if (hunt.phase !== "hunting" || hunt.tapped.includes(spotId)) {
    return state;
  }
  const spot = hunt.spots.find((item) => item.id === spotId);
  if (spot === undefined || spot.appearMs > hunt.elapsedMs) {
    return state;
  }
  return { ...state, eggHunt: { ...hunt, tapped: [...hunt.tapped, spotId] } };
}

export function readEggHunt(value: unknown): EggHunt {
  if (!isRecord(value)) {
    return initialEggHunt();
  }
  if (value.phase === "charging") {
    return readCharging(value) ?? initialEggHunt();
  }
  if (value.phase === "ready") {
    return readReady(value) ?? initialEggHunt();
  }
  if (value.phase === "hunting") {
    return readHunting(value) ?? initialEggHunt();
  }
  return initialEggHunt();
}

function finishHunt(state: GameState, hunt: Extract<EggHunt, { phase: "hunting" }>): {
  state: GameState;
  event: HuntEvent;
} {
  const tapped = new Set(hunt.tapped);
  let eggsCollected = 0;
  let golden = 0;
  for (const spot of hunt.spots) {
    if (!tapped.has(spot.id)) {
      continue;
    }
    if (spot.golden) {
      golden += 1;
    } else {
      eggsCollected += 1;
    }
  }
  const reward = clutchReward(state) + golden * eggHunt.goldenBonusEggs;
  const seed = hunt.seed + 1;
  return {
    state: {
      ...state,
      eggs: state.eggs + reward,
      eggHunt: { phase: "charging", elapsedMs: 0, gapMs: gapForSeed(seed), seed },
    },
    event: { kind: "ended", id: hunt.seed, eggs: eggsCollected, golden, reward },
  };
}

function spotsForSeed(seed: number): EggSpot[] {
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

function mix(seed: number): number {
  let x = Math.trunc(seed) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

function readCharging(value: Record<string, unknown>): EggHunt | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const gapMs = readGap(value.gapMs);
  const seed = readSeed(value.seed);
  if (elapsedMs === undefined || gapMs === undefined || seed === undefined) {
    return undefined;
  }
  return { phase: "charging", elapsedMs, gapMs, seed };
}

function readReady(value: Record<string, unknown>): EggHunt | undefined {
  const seed = readSeed(value.seed);
  if (seed === undefined) {
    return undefined;
  }
  return { phase: "ready", seed };
}

function readHunting(value: Record<string, unknown>): EggHunt | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const seed = readSeed(value.seed);
  const spots = readSpots(value.spots);
  const tapped = readTapped(value.tapped);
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

function readSpots(value: unknown): EggSpot[] | undefined {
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

function readTapped(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const tapped: number[] = [];
  for (const entry of value) {
    if (!isFiniteNumber(entry)) {
      return undefined;
    }
    tapped.push(entry);
  }
  return tapped;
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
