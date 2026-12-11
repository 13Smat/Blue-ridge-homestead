import { advance } from "./advance.ts";
import { incomeCentsPerMinute } from "./rates.ts";
import { feedHens, gatherEgg, pickPlant, tickChores } from "./chores.ts";
import { beds, chores, costCents, eggs, standRush, upgrades } from "./content.ts";
import { openMiniGame, serveCustomer, tapEgg, tickMiniGames } from "./miniGames.ts";
import { computeOffline } from "./offline.ts";
import { currentRushCustomer, fullClearCents } from "./standRush.ts";
import { initialState } from "./state.ts";
import type { GameState, MiniGameId, UpgradeId } from "./types.ts";
import { bestUnlockedCrop, buy, setBedCrop } from "./upgrades.ts";

const order = [
  "bed",
  "traffic",
  "hens",
  "soil",
  "nest",
  "cellar",
  "sign",
  "corn",
  "sawmill",
  "runner",
  "squash",
] as const satisfies readonly UpgradeId[];

const gates = ["corn", "sawmill", "squash"] as const satisfies readonly UpgradeId[];

const buyGaps = [60, 75, 90] as const;

export const designTimeline = [
  { sec: 61, id: "bed" },
  { sec: 133, id: "bed" },
  { sec: 187, id: "traffic" },
  { sec: 250, id: "hens" },
  { sec: 316, id: "soil" },
  { sec: 385, id: "traffic" },
  { sec: 463, id: "bed" },
  { sec: 532, id: "hens" },
  { sec: 604, id: "nest" },
  { sec: 679, id: "soil" },
  { sec: 757, id: "traffic" },
  { sec: 838, id: "cellar" },
  { sec: 925, id: "hens" },
  { sec: 1012, id: "sign" },
  { sec: 1090, id: "corn" },
  { sec: 1162, id: "bed" },
  { sec: 1213, id: "nest" },
  { sec: 1246, id: "soil" },
  { sec: 1282, id: "traffic" },
  { sec: 1321, id: "hens" },
  { sec: 1375, id: "cellar" },
  { sec: 1432, id: "traffic" },
  { sec: 1498, id: "soil" },
  { sec: 1579, id: "sign" },
  { sec: 1651, id: "nest" },
  { sec: 1726, id: "sawmill" },
  { sec: 1786, id: "runner" },
] as const satisfies readonly { sec: number; id: UpgradeId }[];

export type HuntPlay = "none" | "half" | "all";

export type SessionPurchase = {
  readonly sec: number;
  readonly id: UpgradeId;
  readonly level: number;
  readonly costCents: number;
};

export type SessionResult = {
  readonly purchases: readonly SessionPurchase[];
  readonly state: GameState;
  readonly huntEggs: number;
  readonly laidEggs: number;
  readonly huntsOffered: number;
  readonly huntsTapped: number;
  readonly rushCents: number;
  readonly choreCents: number;
  readonly choresDone: number;
  readonly offers: readonly MiniGameId[];
  readonly windows: number;
  readonly affordableWindows: number;
};

export type TimelineHit = {
  readonly id: UpgradeId;
  readonly level: number;
  readonly designSec: number;
  readonly actualSec: number | undefined;
};

export type OfflineStay = {
  readonly leaveSec: number;
  readonly awayHours: number;
  readonly payoutCents: number;
  readonly creditedSeconds: number;
  readonly newGates: readonly UpgradeId[];
  readonly nextCostCents: number | undefined;
};

export function percentOff(actual: number, target: number): number {
  return ((actual - target) / target) * 100;
}

export function clock(sec: number): string {
  const minutes = Math.floor(sec / 60);
  const seconds = sec % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function runGreedy(seconds: number): SessionResult {
  let state = initialState();
  const purchases: SessionPurchase[] = [];
  for (let sec = 0; sec < seconds; sec += 1) {
    state = plantBest(advance(state, 1));
    if (sec % 3 !== 0) continue;
    const next = cheapest(state);
    const purchase = taken(state, next, sec + 1);
    if (purchase === undefined) continue;
    purchases.push(purchase);
    state = next;
  }
  return {
    purchases,
    state,
    huntEggs: 0,
    laidEggs: 0,
    huntsOffered: 0,
    huntsTapped: 0,
    rushCents: 0,
    choreCents: 0,
    choresDone: 0,
    offers: [],
    windows: 0,
    affordableWindows: 0,
  };
}

export function greedyStateAt(seconds: number): GameState {
  return runGreedy(seconds).state;
}

export function runCasual(seconds: number, hunts: HuntPlay): SessionResult {
  let state = initialState();
  const purchases: SessionPurchase[] = [];
  const seen = new Set<number>();
  let nextBuy = 75;
  let gapIndex = 0;
  let huntEggs = 0;
  let laidEggs = 0;
  let huntsOffered = 0;
  let huntsTapped = 0;
  let rushCents = 0;
  let choreCents = 0;
  let choresDone = 0;
  const offers: MiniGameId[] = [];
  let windows = 0;
  let affordableWindows = 0;
  for (let sec = 0; sec < seconds; sec += 1) {
    laidEggs += eggsLaidByStep(state);
    state = advance(state, 1);
    const ready = noteReady(state, hunts, seen);
    state = ready.state;
    if (ready.offered) huntsOffered += 1;
    if (ready.game !== undefined) offers.push(ready.game);
    if (ready.tapped) huntsTapped += 1;
    if (ready.tapping) state = playActive(state);
    const ticked = tickMiniGames(state, 1000);
    state = ticked.state;
    if (ticked.event?.kind === "ended" && ticked.event.game === "egg_hunt") huntEggs += ticked.event.reward;
    if (ticked.event?.kind === "ended" && ticked.event.game === "stand_rush") rushCents += ticked.event.reward;
    const choreTick = tickChores(state, 1000);
    state = choreTick.state;
    if (hunts === "all") {
      const played = playChore(state);
      state = played.state;
      choreCents += played.cents;
      if (played.done) choresDone += 1;
    }
    if (sec + 1 !== nextBuy) continue;
    windows += 1;
    if (order.some((id) => buy(state, id).ok)) affordableWindows += 1;
    let bought = state;
    let guard = 0;
    while (guard < 8) {
      const next = cheapest(bought);
      const purchase = taken(bought, next, sec + 1);
      if (purchase === undefined) break;
      purchases.push(purchase);
      bought = next;
      guard += 1;
    }
    state = plantBest(bought);
    nextBuy += buyGaps[gapIndex % buyGaps.length] ?? 75;
    gapIndex += 1;
  }
  return {
    purchases,
    state,
    huntEggs,
    laidEggs,
    huntsOffered,
    huntsTapped,
    rushCents,
    choreCents,
    choresDone,
    offers,
    windows,
    affordableWindows,
  };
}

export function miniGameBalanceLines(seconds = 30 * 60): readonly string[] {
  const quiet = runCasual(seconds, "none");
  const every = runCasual(seconds, "all");
  const ratio = quiet.state.moneyCents === 0 ? 0 : every.state.moneyCents / quiet.state.moneyCents;
  const quietIncome = incomeCentsPerMinute(quiet.state);
  const incomeRatio = quietIncome === 0 ? 0 : incomeCentsPerMinute(every.state) / quietIncome;
  const eggHunts = every.offers.filter((game) => game === "egg_hunt").length;
  const standRushes = every.offers.filter((game) => game === "stand_rush").length;
  return [
    `quietMoneyCents\t${quiet.state.moneyCents}`,
    `eagerMoneyCents\t${every.state.moneyCents}`,
    `eagerToQuiet\t${ratio.toFixed(3)}`,
    `incomeRatio\t${incomeRatio.toFixed(3)}`,
    `offers\t${every.offers.length}`,
    `eggHunts\t${eggHunts}`,
    `standRushes\t${standRushes}`,
    `rushCents\t${every.rushCents}`,
    `choresDone\t${every.choresDone}`,
    `choreCents\t${every.choreCents}`,
    `rewardMs\t${standRush.rewardMs}`,
    `choreRewardMs\t${chores.rewardMs}`,
    `startingFullClearCents\t${fullClearCents(initialState())}`,
  ];
}

export function matchDesign(purchases: readonly SessionPurchase[]): readonly TimelineHit[] {
  const seen = new Map<UpgradeId, number>();
  return designTimeline.map((target) => {
    const index = seen.get(target.id) ?? 0;
    seen.set(target.id, index + 1);
    const hit = purchases.filter((purchase) => purchase.id === target.id)[index];
    return {
      id: target.id,
      level: hit?.level ?? index + 1,
      designSec: target.sec,
      actualSec: hit?.sec,
    };
  });
}

export function greedyBalanceLines(seconds = 50 * 60): readonly string[] {
  const hits = matchDesign(runGreedy(seconds).purchases);
  return hits.map((hit) => {
    const actual = hit.actualSec;
    const delta = actual === undefined ? "missing" : percentOff(actual, hit.designSec).toFixed(1);
    const when = actual === undefined ? "missing" : clock(actual);
    return `${clock(hit.designSec)}\t${hit.id} ${hit.level}\t${when}\t${delta}`;
  });
}

export function offlineStay(leaveSec: number, awayHours: number): OfflineStay {
  const left = leaveSec === 0 ? initialState() : greedyStateAt(leaveSec);
  const away = computeOffline({
    state: left,
    lastSeenAt: 0,
    now: awayHours * 3_600_000,
  });
  const spent = spend(away.state);
  return {
    leaveSec,
    awayHours,
    payoutCents: away.payout,
    creditedSeconds: away.creditedSeconds,
    newGates: gates.filter((id) => left.upgrades[id] < 1 && spent.upgrades[id] >= 1),
    nextCostCents: cheapestCost(left),
  };
}

function spend(state: GameState): GameState {
  let next = state;
  for (let i = 0; i < order.length * 8; i += 1) {
    const bought = cheapest(next);
    if (bought === next) return next;
    next = bought;
  }
  return next;
}

function cheapestCost(state: GameState): number | undefined {
  let best: number | undefined;
  for (const id of order) {
    const row = upgrades[id];
    if ("requires" in row && state.upgrades[row.requires] < 1) continue;
    if (state.upgrades[id] >= row.max) continue;
    if (row.effect.kind === "bed" && state.beds.length >= beds.max) continue;
    const cost = costCents(id, state.upgrades[id]);
    if (best === undefined || cost < best) best = cost;
  }
  return best;
}

function cheapest(state: GameState): GameState {
  let bestId: UpgradeId | undefined;
  let bestCost = Infinity;
  for (const id of order) {
    if (!buy(state, id).ok) continue;
    const cost = costCents(id, state.upgrades[id]);
    if (cost < bestCost) {
      bestId = id;
      bestCost = cost;
    }
  }
  if (bestId === undefined) return state;
  const chosen = buy(state, bestId);
  return chosen.ok ? chosen.state : state;
}

function taken(before: GameState, after: GameState, sec: number): SessionPurchase | undefined {
  const id = order.find((candidate) => after.upgrades[candidate] > before.upgrades[candidate]);
  if (id === undefined) return undefined;
  return { sec, id, level: after.upgrades[id], costCents: costCents(id, before.upgrades[id]) };
}

function plantBest(state: GameState): GameState {
  const crop = bestUnlockedCrop(state);
  let next = state;
  for (let bed = 0; bed < next.beds.length; bed += 1) {
    next = setBedCrop(next, bed, crop);
  }
  return next;
}

function eggsLaidByStep(state: GameState): number {
  const factor = 100 + upgrades.nest.effect.percent * state.upgrades.nest;
  const gain = Math.round((state.hens * 1000 * factor) / 100);
  return Math.floor((state.eggProgressMs + gain) / eggs.layMs);
}

function wantsTap(seed: number, hunts: HuntPlay): boolean {
  if (hunts === "all") return true;
  if (hunts === "half") return seed % 2 === 1;
  return false;
}

function noteReady(
  state: GameState,
  hunts: HuntPlay,
  seen: Set<number>,
): { state: GameState; offered: boolean; tapped: boolean; tapping: boolean; game: MiniGameId | undefined } {
  const offer = state.miniGames.offer;
  if (offer.phase === "hunting" || offer.phase === "rushing") {
    return { state, offered: false, tapped: false, tapping: wantsTap(offer.seed, hunts), game: undefined };
  }
  if (offer.phase !== "ready") {
    return { state, offered: false, tapped: false, tapping: false, game: undefined };
  }
  if (seen.has(offer.id)) {
    return { state, offered: false, tapped: false, tapping: false, game: undefined };
  }
  seen.add(offer.id);
  if (hunts === "none") {
    return { state, offered: true, tapped: false, tapping: false, game: offer.game };
  }
  const tapping = wantsTap(offer.seed, hunts);
  return { state: openMiniGame(state).state, offered: true, tapped: tapping, tapping, game: offer.game };
}

function playActive(state: GameState): GameState {
  const offer = state.miniGames.offer;
  if (offer.phase === "hunting") {
    let next = state;
    for (const spot of offer.spots) {
      if (spot.appearMs <= offer.elapsedMs) next = tapEgg(next, spot.id);
    }
    return next;
  }
  if (offer.phase !== "rushing") return state;
  let next = state;
  for (let guard = 0; guard < standRush.customerCount; guard += 1) {
    const live = next.miniGames.offer;
    if (live.phase !== "rushing") return next;
    const current = currentRushCustomer(live);
    if (current === undefined) return next;
    const served = serveCustomer(next, current.want);
    if (served === next) return next;
    next = served;
  }
  return next;
}

function playChore(state: GameState): { state: GameState; cents: number; done: boolean } {
  const offer = state.chores.offer;
  const harvest = offer.phase === "harvesting" || (offer.phase === "offered" && offer.chore === "harvest");
  const feed = offer.phase === "feeding" || (offer.phase === "offered" && offer.chore === "feed");
  if (!harvest && !feed) {
    return { state, cents: 0, done: false };
  }
  const before = state.moneyCents;
  let next = state;
  if (harvest) {
    const live = next.chores.offer;
    const count =
      live.phase === "harvesting" || (live.phase === "offered" && live.chore === "harvest") ? live.plantCount : 0;
    for (let plant = 0; plant < count; plant += 1) {
      next = pickPlant(next, plant).state;
    }
  } else {
    next = feedHens(next).state;
    next = tickChores(next, chores.feedBeatMs).state;
    const live = next.chores.offer;
    const count = live.phase === "feeding" ? live.eggCount : 0;
    for (let egg = 0; egg < count; egg += 1) {
      next = gatherEgg(next, egg).state;
    }
  }
  return {
    state: next,
    cents: next.moneyCents - before,
    done: next.chores.offer.phase === "charging",
  };
}
