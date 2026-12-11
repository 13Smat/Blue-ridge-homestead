import { quietElapsed } from "./attention.ts";
import { chores } from "./content.ts";
import { mix } from "./eggHunt.ts";
import { incomeCentsPerMinute } from "./rates.ts";
import type { ChoreEvent, ChoreId, ChoreOffer, Chores, GameState } from "./types.ts";

export function initialChores(): Chores {
  return {
    seed: 1,
    offer: { phase: "charging", elapsedMs: 0, gapMs: choreGapForSeed(1), next: "harvest", id: 1 },
  };
}

export function choreGapForSeed(seed: number): number {
  const span = chores.maxGapMs - chores.minGapMs;
  return chores.minGapMs + (mix(seed) % (span + 1));
}

export function harvestPlantCount(seed: number): number {
  const span = chores.harvestMaxPicks - chores.harvestMinPicks;
  return chores.harvestMinPicks + (mix(seed + 3) % (span + 1));
}

export function choreRewardCents(state: GameState): number {
  const scaled = Math.round((incomeCentsPerMinute(state) * chores.rewardMs) / 60_000);
  return Math.max(chores.minRewardCents, scaled);
}

export function pickShareCents(rewardCents: number, count: number, index: number): number {
  if (count <= 0 || index < 0 || index >= count) {
    return 0;
  }
  const base = Math.floor(rewardCents / count);
  const remainder = rewardCents - base * count;
  return base + (index === count - 1 ? remainder : 0);
}

export function activeChore(offer: ChoreOffer): ChoreId | null {
  if (offer.phase === "charging") {
    return null;
  }
  if (offer.phase === "harvesting") {
    return "harvest";
  }
  if (offer.phase === "feeding") {
    return "feed";
  }
  return offer.chore;
}

export function tickChores(
  state: GameState,
  elapsedMs: number,
): { state: GameState; event: ChoreEvent | null } {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return { state, event: null };
  }
  const offer = state.chores.offer;
  if (offer.phase === "charging") {
    return tickCharging(state, offer, elapsedMs);
  }
  const elapsed = offer.elapsedMs + elapsedMs;
  if (elapsed < chores.expireMs) {
    return { state: withOffer(state, { ...offer, elapsedMs: elapsed }), event: null };
  }
  return expire(state, offer);
}

export function pickPlant(
  state: GameState,
  plantId: number,
): { state: GameState; events: readonly ChoreEvent[] } {
  const offer = state.chores.offer;
  if (offer.phase === "offered" && offer.chore === "harvest") {
    const started = beginHarvest(state, offer);
    const picked = pickHarvest(started.state, plantId);
    return { state: picked.state, events: [...started.events, ...picked.events] };
  }
  if (offer.phase !== "harvesting") {
    return { state, events: [] };
  }
  return pickHarvest(state, plantId);
}

export function feedHens(state: GameState): { state: GameState; events: readonly ChoreEvent[] } {
  const offer = state.chores.offer;
  if (offer.phase !== "offered" || offer.chore !== "feed") {
    return { state, events: [] };
  }
  return {
    state: withOffer(state, {
      phase: "feeding",
      id: offer.id,
      seed: offer.seed,
      elapsedMs: 0,
      rewardCents: offer.rewardCents,
      eggCount: offer.eggCount,
      gathered: [],
      paidCents: 0,
    }),
    events: [{ kind: "started", id: offer.id, chore: "feed", reward: offer.rewardCents }],
  };
}

export function gatherEgg(
  state: GameState,
  eggId: number,
): { state: GameState; events: readonly ChoreEvent[] } {
  const offer = state.chores.offer;
  if (offer.phase !== "feeding" || offer.elapsedMs < chores.feedBeatMs) {
    return { state, events: [] };
  }
  if (!Number.isInteger(eggId) || eggId < 0 || eggId >= offer.eggCount || offer.gathered.includes(eggId)) {
    return { state, events: [] };
  }
  const share = pickShareCents(offer.rewardCents, offer.eggCount, offer.gathered.length);
  const gathered = [...offer.gathered, eggId];
  const paidCents = offer.paidCents + share;
  const paid: GameState = {
    ...state,
    moneyCents: state.moneyCents + share,
    chores: { ...state.chores, offer: { ...offer, gathered, paidCents } },
  };
  if (gathered.length < offer.eggCount) {
    return { state: paid, events: [] };
  }
  const done = finish(paid, "feed", offer.id, "completed", offer.rewardCents);
  return { state: done.state, events: [done.event] };
}

export function readChores(value: unknown): Chores {
  if (!isRecord(value)) {
    return initialChores();
  }
  const seed = readCount(value.seed);
  const offer = readCharging(value.offer);
  if (seed === undefined || offer === undefined) {
    return initialChores();
  }
  return { seed, offer };
}

export function persistedChores(current: Chores): Chores {
  const offer = current.offer;
  if (offer.phase === "charging") {
    return current;
  }
  const chore = activeChore(offer);
  if (chore === null) {
    return current;
  }
  const seed = current.seed + 1;
  const id = offer.id + 1;
  return {
    seed,
    offer: {
      phase: "charging",
      elapsedMs: 0,
      gapMs: choreGapForSeed(id),
      next: chore === "harvest" ? "feed" : "harvest",
      id,
    },
  };
}

export function eggsReady(offer: ChoreOffer): boolean {
  return offer.phase === "feeding" && offer.elapsedMs >= chores.feedBeatMs;
}

function tickCharging(
  state: GameState,
  offer: Extract<ChoreOffer, { phase: "charging" }>,
  elapsedMs: number,
): { state: GameState; event: ChoreEvent | null } {
  const elapsed = offer.elapsedMs + elapsedMs;
  if (elapsed < offer.gapMs) {
    return { state: withOffer(state, { ...offer, elapsedMs: elapsed }), event: null };
  }
  if (state.miniGames.offer.phase !== "charging") {
    if (offer.elapsedMs === offer.gapMs) {
      return { state, event: null };
    }
    return { state: withOffer(state, { ...offer, elapsedMs: offer.gapMs }), event: null };
  }
  return openChore(state, offer);
}

function openChore(
  state: GameState,
  offer: Extract<ChoreOffer, { phase: "charging" }>,
): { state: GameState; event: ChoreEvent } {
  const rewardCents = choreRewardCents(state);
  const seed = state.chores.seed;
  if (offer.next === "harvest") {
    const plantCount = harvestPlantCount(seed);
    return {
      state: withOffer(state, {
        phase: "offered",
        chore: "harvest",
        id: offer.id,
        seed,
        elapsedMs: 0,
        rewardCents,
        plantCount,
      }),
      event: { kind: "offered", id: offer.id, chore: "harvest", reward: rewardCents },
    };
  }
  return {
    state: withOffer(state, {
      phase: "offered",
      chore: "feed",
      id: offer.id,
      seed,
      elapsedMs: 0,
      rewardCents,
      eggCount: chores.eggCount,
    }),
    event: { kind: "offered", id: offer.id, chore: "feed", reward: rewardCents },
  };
}

function beginHarvest(
  state: GameState,
  offer: Extract<ChoreOffer, { phase: "offered"; chore: "harvest" }>,
): { state: GameState; events: readonly ChoreEvent[] } {
  return {
    state: withOffer(state, {
      phase: "harvesting",
      id: offer.id,
      seed: offer.seed,
      elapsedMs: 0,
      rewardCents: offer.rewardCents,
      plantCount: offer.plantCount,
      picked: [],
      paidCents: 0,
    }),
    events: [{ kind: "started", id: offer.id, chore: "harvest", reward: offer.rewardCents }],
  };
}

function pickHarvest(
  state: GameState,
  plantId: number,
): { state: GameState; events: readonly ChoreEvent[] } {
  const offer = state.chores.offer;
  if (offer.phase !== "harvesting") {
    return { state, events: [] };
  }
  if (!Number.isInteger(plantId) || plantId < 0 || plantId >= offer.plantCount || offer.picked.includes(plantId)) {
    return { state, events: [] };
  }
  const share = pickShareCents(offer.rewardCents, offer.plantCount, offer.picked.length);
  const picked = [...offer.picked, plantId];
  const paid: GameState = {
    ...state,
    moneyCents: state.moneyCents + share,
    chores: {
      ...state.chores,
      offer: { ...offer, picked, paidCents: offer.paidCents + share },
    },
  };
  if (picked.length < offer.plantCount) {
    return { state: paid, events: [] };
  }
  const done = finish(paid, "harvest", offer.id, "completed", offer.rewardCents);
  return { state: done.state, events: [done.event] };
}

function expire(
  state: GameState,
  offer: Exclude<ChoreOffer, { phase: "charging" }>,
): { state: GameState; event: ChoreEvent } {
  const chore = activeChore(offer);
  const reward = offer.phase === "offered" || chore === null ? 0 : offer.paidCents;
  return finish(state, chore ?? "harvest", offer.id, "expired", reward);
}

function finish(
  state: GameState,
  chore: ChoreId,
  id: number,
  kind: "completed" | "expired",
  reward: number,
): { state: GameState; event: ChoreEvent } {
  const nextId = id + 1;
  const seed = state.chores.seed + 1;
  const next: GameState = {
    ...state,
    chores: {
      seed,
      offer: {
        phase: "charging",
        elapsedMs: 0,
        gapMs: choreGapForSeed(nextId),
        next: chore === "harvest" ? "feed" : "harvest",
        id: nextId,
      },
    },
  };
  return {
    state: holdMini(next),
    event: { kind, id, chore, reward },
  };
}

function holdMini(state: GameState): GameState {
  const offer = state.miniGames.offer;
  if (offer.phase !== "charging") {
    return state;
  }
  const elapsedMs = quietElapsed(offer.elapsedMs, offer.gapMs, chores.quietMs);
  if (elapsedMs === offer.elapsedMs) {
    return state;
  }
  return { ...state, miniGames: { ...state.miniGames, offer: { ...offer, elapsedMs } } };
}

function withOffer(state: GameState, offer: ChoreOffer): GameState {
  return { ...state, chores: { ...state.chores, offer } };
}

function readCharging(value: unknown): Extract<ChoreOffer, { phase: "charging" }> | undefined {
  if (!isRecord(value) || value.phase !== "charging") {
    return undefined;
  }
  const elapsedMs = readElapsed(value.elapsedMs);
  const gapMs = readGap(value.gapMs);
  const id = readCount(value.id);
  const next = readChore(value.next);
  if (elapsedMs === undefined || gapMs === undefined || id === undefined || next === undefined) {
    return undefined;
  }
  if (elapsedMs > gapMs) {
    return undefined;
  }
  return { phase: "charging", elapsedMs, gapMs, id, next };
}

function readChore(value: unknown): ChoreId | undefined {
  if (value === "harvest" || value === "feed") {
    return value;
  }
  return undefined;
}

function readGap(value: unknown): number | undefined {
  if (!isFiniteNumber(value) || value < chores.minGapMs || value > chores.maxGapMs) {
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

function readCount(value: unknown): number | undefined {
  if (!isFiniteNumber(value)) {
    return undefined;
  }
  const count = Math.trunc(value);
  if (count < 1) {
    return undefined;
  }
  return count;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
