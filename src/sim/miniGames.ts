import { quietElapsed } from "./attention.ts";
import { chores as choreRules, eggHunt, standRush } from "./content.ts";
import { clutchReward, gapForSeed, readEggSpots, readIdList, readLegacyEggHunt, spotsForSeed } from "./eggHunt.ts";
import { currentRushCustomer, customersForSeed, standRushReward, unlockedGoods } from "./standRush.ts";
import type {
  GameState,
  MiniGameEvent,
  MiniGameId,
  MiniGameOffer,
  MiniGames,
  RushCustomer,
  StandGood,
} from "./types.ts";

const standGoods = ["beans", "eggs", "corn", "squash"] as const satisfies readonly StandGood[];

export function initialMiniGames(): MiniGames {
  return {
    offer: { phase: "charging", elapsedMs: 0, gapMs: gapForSeed(1), next: "egg_hunt", id: 1 },
    eggSeed: 1,
    rushSeed: 1,
  };
}

export function tickMiniGames(
  state: GameState,
  elapsedMs: number,
): { state: GameState; event: MiniGameEvent | null } {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return { state, event: null };
  }
  const offer = state.miniGames.offer;
  if (offer.phase === "ready") {
    return { state, event: null };
  }
  if (offer.phase === "charging") {
    const elapsed = offer.elapsedMs + elapsedMs;
    if (elapsed < offer.gapMs) {
      return { state: withOffer(state, { ...offer, elapsedMs: elapsed }), event: null };
    }
    if (state.chores.offer.phase !== "charging") {
      if (offer.elapsedMs === offer.gapMs) {
        return { state, event: null };
      }
      return { state: withOffer(state, { ...offer, elapsedMs: offer.gapMs }), event: null };
    }
    const seed = offer.next === "egg_hunt" ? state.miniGames.eggSeed : state.miniGames.rushSeed;
    return {
      state: withOffer(state, { phase: "ready", game: offer.next, id: offer.id, seed }),
      event: null,
    };
  }
  if (offer.phase === "hunting") {
    const elapsed = Math.min(offer.elapsedMs + elapsedMs, eggHunt.durationMs);
    if (elapsed < eggHunt.durationMs) {
      return { state: withOffer(state, { ...offer, elapsedMs: elapsed }), event: null };
    }
    return finishHunt(state, offer);
  }
  const elapsed = Math.min(offer.elapsedMs + elapsedMs, standRush.durationMs);
  if (elapsed < standRush.durationMs) {
    return { state: withOffer(state, { ...offer, elapsedMs: elapsed }), event: null };
  }
  return finishRush(state, offer);
}

export function openMiniGame(state: GameState): { state: GameState; event: MiniGameEvent | null } {
  const offer = state.miniGames.offer;
  if (offer.phase !== "ready") {
    return { state, event: null };
  }
  if (offer.game === "egg_hunt") {
    return {
      state: withOffer(state, {
        phase: "hunting",
        id: offer.id,
        seed: offer.seed,
        elapsedMs: 0,
        spots: spotsForSeed(offer.seed),
        tapped: [],
      }),
      event: { kind: "started", id: offer.id, game: "egg_hunt" },
    };
  }
  return {
    state: withOffer(state, {
      phase: "rushing",
      id: offer.id,
      seed: offer.seed,
      elapsedMs: 0,
      customers: customersForSeed(offer.seed, unlockedGoods(state)),
      served: [],
      missed: [],
      streak: 0,
      bestStreak: 0,
    }),
    event: { kind: "started", id: offer.id, game: "stand_rush" },
  };
}

export function tapEgg(state: GameState, spotId: number): GameState {
  const offer = state.miniGames.offer;
  if (offer.phase !== "hunting" || offer.tapped.includes(spotId)) {
    return state;
  }
  const spot = offer.spots.find((item) => item.id === spotId);
  if (spot === undefined || spot.appearMs > offer.elapsedMs) {
    return state;
  }
  return withOffer(state, { ...offer, tapped: [...offer.tapped, spotId] });
}

export function serveCustomer(state: GameState, good: StandGood): GameState {
  const offer = state.miniGames.offer;
  if (offer.phase !== "rushing" || !unlockedGoods(state).includes(good)) {
    return state;
  }
  const current = currentRushCustomer(offer);
  if (current === undefined) {
    return state;
  }
  if (current.want !== good) {
    return withOffer(state, { ...offer, missed: [...offer.missed, current.id], streak: 0 });
  }
  const streak = offer.streak + 1;
  return withOffer(state, {
    ...offer,
    served: [...offer.served, current.id],
    streak,
    bestStreak: Math.max(offer.bestStreak, streak),
  });
}

export function readMiniGames(value: unknown, legacy?: unknown): MiniGames {
  if (value !== undefined) {
    return parseMiniGames(value) ?? initialMiniGames();
  }
  return fromLegacy(readLegacyEggHunt(legacy)) ?? initialMiniGames();
}

function finishHunt(
  state: GameState,
  offer: Extract<MiniGameOffer, { phase: "hunting" }>,
): { state: GameState; event: MiniGameEvent } {
  const tapped = new Set(offer.tapped);
  let eggsCollected = 0;
  let golden = 0;
  for (const spot of offer.spots) {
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
  const id = offer.id + 1;
  return {
    state: holdChores({
      ...state,
      eggs: state.eggs + reward,
      miniGames: {
        eggSeed: state.miniGames.eggSeed + 1,
        rushSeed: state.miniGames.rushSeed,
        offer: { phase: "charging", elapsedMs: 0, gapMs: gapForSeed(id), next: "stand_rush", id },
      },
    }),
    event: { kind: "ended", id: offer.id, game: "egg_hunt", eggs: eggsCollected, golden, reward },
  };
}

function finishRush(
  state: GameState,
  offer: Extract<MiniGameOffer, { phase: "rushing" }>,
): { state: GameState; event: MiniGameEvent } {
  const reward = standRushReward(state, offer.served.length, offer.bestStreak);
  const id = offer.id + 1;
  return {
    state: holdChores({
      ...state,
      moneyCents: state.moneyCents + reward,
      miniGames: {
        eggSeed: state.miniGames.eggSeed,
        rushSeed: state.miniGames.rushSeed + 1,
        offer: { phase: "charging", elapsedMs: 0, gapMs: gapForSeed(id), next: "egg_hunt", id },
      },
    }),
    event: {
      kind: "ended",
      id: offer.id,
      game: "stand_rush",
      served: offer.served.length,
      streak: offer.bestStreak,
      reward,
    },
  };
}

function withOffer(state: GameState, offer: MiniGameOffer): GameState {
  return { ...state, miniGames: { ...state.miniGames, offer } };
}

function holdChores(state: GameState): GameState {
  const offer = state.chores.offer;
  if (offer.phase !== "charging") {
    return state;
  }
  const elapsedMs = quietElapsed(offer.elapsedMs, offer.gapMs, choreRules.quietMs);
  if (elapsedMs === offer.elapsedMs) {
    return state;
  }
  return { ...state, chores: { ...state.chores, offer: { ...offer, elapsedMs } } };
}

function fromLegacy(hunt: ReturnType<typeof readLegacyEggHunt>): MiniGames | undefined {
  if (hunt === undefined) {
    return undefined;
  }
  if (hunt.phase === "charging") {
    return {
      eggSeed: hunt.seed,
      rushSeed: 1,
      offer: {
        phase: "charging",
        elapsedMs: hunt.elapsedMs,
        gapMs: hunt.gapMs,
        next: "egg_hunt",
        id: hunt.seed,
      },
    };
  }
  if (hunt.phase === "ready") {
    return {
      eggSeed: hunt.seed,
      rushSeed: 1,
      offer: { phase: "ready", game: "egg_hunt", id: hunt.seed, seed: hunt.seed },
    };
  }
  return {
    eggSeed: hunt.seed,
    rushSeed: 1,
    offer: {
      phase: "hunting",
      id: hunt.seed,
      seed: hunt.seed,
      elapsedMs: hunt.elapsedMs,
      spots: hunt.spots,
      tapped: hunt.tapped,
    },
  };
}

function parseMiniGames(value: unknown): MiniGames | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const eggSeed = readSeed(value.eggSeed);
  const rushSeed = readSeed(value.rushSeed);
  const offer = parseOffer(value.offer);
  if (eggSeed === undefined || rushSeed === undefined || offer === undefined) {
    return undefined;
  }
  return { eggSeed, rushSeed, offer };
}

function parseOffer(value: unknown): MiniGameOffer | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  if (value.phase === "charging") {
    return parseCharging(value);
  }
  if (value.phase === "ready") {
    return parseReady(value);
  }
  if (value.phase === "hunting") {
    return parseHunting(value);
  }
  if (value.phase === "rushing") {
    return parseRushing(value);
  }
  return undefined;
}

function parseCharging(value: Record<string, unknown>): MiniGameOffer | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const gapMs = readGap(value.gapMs);
  const id = readSeed(value.id);
  const next = readGame(value.next);
  if (elapsedMs === undefined || gapMs === undefined || id === undefined || next === undefined) {
    return undefined;
  }
  return { phase: "charging", elapsedMs, gapMs, id, next };
}

function parseReady(value: Record<string, unknown>): MiniGameOffer | undefined {
  const id = readSeed(value.id);
  const seed = readSeed(value.seed);
  const game = readGame(value.game);
  if (id === undefined || seed === undefined || game === undefined) {
    return undefined;
  }
  return { phase: "ready", id, seed, game };
}

function parseHunting(value: Record<string, unknown>): MiniGameOffer | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const id = readSeed(value.id);
  const seed = readSeed(value.seed);
  const spots = readEggSpots(value.spots);
  const tapped = readIdList(value.tapped);
  if (
    elapsedMs === undefined ||
    id === undefined ||
    seed === undefined ||
    spots === undefined ||
    tapped === undefined
  ) {
    return undefined;
  }
  return {
    phase: "hunting",
    elapsedMs: Math.min(elapsedMs, eggHunt.durationMs),
    id,
    seed,
    spots,
    tapped,
  };
}

function parseRushing(value: Record<string, unknown>): MiniGameOffer | undefined {
  const elapsedMs = readElapsed(value.elapsedMs);
  const id = readSeed(value.id);
  const seed = readSeed(value.seed);
  const customers = readCustomers(value.customers);
  const served = readIdList(value.served);
  const missed = readIdList(value.missed);
  const streak = readCount(value.streak);
  const bestStreak = readCount(value.bestStreak);
  if (
    elapsedMs === undefined ||
    id === undefined ||
    seed === undefined ||
    customers === undefined ||
    served === undefined ||
    missed === undefined ||
    streak === undefined ||
    bestStreak === undefined
  ) {
    return undefined;
  }
  return {
    phase: "rushing",
    elapsedMs: Math.min(elapsedMs, standRush.durationMs),
    id,
    seed,
    customers,
    served,
    missed,
    streak,
    bestStreak,
  };
}

function readCustomers(value: unknown): readonly RushCustomer[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const customers: RushCustomer[] = [];
  for (const entry of value) {
    const customer = readCustomer(entry);
    if (customer === undefined) {
      return undefined;
    }
    customers.push(customer);
  }
  return customers;
}

function readCustomer(value: unknown): RushCustomer | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = readSeed(value.id);
  const arriveMs = readElapsed(value.arriveMs);
  const want = readGood(value.want);
  if (id === undefined || arriveMs === undefined || want === undefined) {
    return undefined;
  }
  return { id, want, arriveMs };
}

function readGood(value: unknown): StandGood | undefined {
  return standGoods.find((good) => good === value);
}

function readGame(value: unknown): MiniGameId | undefined {
  if (value === "egg_hunt" || value === "stand_rush") {
    return value;
  }
  return undefined;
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

function readCount(value: unknown): number | undefined {
  if (!isFiniteNumber(value) || value < 0) {
    return undefined;
  }
  return Math.trunc(value);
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
