import { expect, test } from "vitest";
import {
  advance,
  chores,
  choreGapForSeed,
  choreRewardCents,
  computeOffline,
  feedHens,
  gatherEgg,
  harvestPlantCount,
  initialState,
  openMiniGame,
  parseSave,
  pickPlant,
  pickShareCents,
  serializeSave,
  tickChores,
  tickMiniGames,
  tickPlay,
} from "./index.ts";
import type { ChoreId, GameState } from "./index.ts";

function offeredHarvest(): GameState {
  const opened = tickChores(initialState(), choreGapForSeed(1));
  if (opened.state.chores.offer.phase !== "offered") {
    throw new Error("expected a harvest offer");
  }
  return opened.state;
}

function clearChore(state: GameState): GameState {
  const offer = state.chores.offer;
  if (offer.phase === "offered" && offer.chore === "harvest") {
    let next = state;
    for (let plant = 0; plant < offer.plantCount; plant += 1) {
      next = pickPlant(next, plant).state;
    }
    return next;
  }
  if (offer.phase === "offered" && offer.chore === "feed") {
    let next = tickChores(feedHens(state).state, chores.feedBeatMs).state;
    const live = next.chores.offer;
    const count = live.phase === "feeding" ? live.eggCount : 0;
    for (let egg = 0; egg < count; egg += 1) {
      next = gatherEgg(next, egg).state;
    }
    return next;
  }
  return state;
}

test("seed 1 offers a six-plant harvest after 176466 ms", () => {
  const state = initialState();
  expect(state.chores).toEqual({
    seed: 1,
    offer: { phase: "charging", elapsedMs: 0, gapMs: 176_466, next: "harvest", id: 1 },
  });
  expect(choreGapForSeed(1)).toBe(176_466);
  expect(harvestPlantCount(1)).toBe(6);
  const early = tickChores(state, 176_465);
  expect(early.event).toBeNull();
  expect(early.state.chores.offer).toEqual({
    phase: "charging",
    elapsedMs: 176_465,
    gapMs: 176_466,
    next: "harvest",
    id: 1,
  });
  const opened = tickChores(early.state, 1);
  const reward = choreRewardCents(state);
  expect(opened.event).toEqual({ kind: "offered", id: 1, chore: "harvest", reward });
  expect(opened.state.chores.offer).toEqual({
    phase: "offered",
    chore: "harvest",
    id: 1,
    seed: 1,
    elapsedMs: 0,
    rewardCents: reward,
    plantCount: 6,
  });
  expect(reward).toBeGreaterThanOrEqual(chores.minRewardCents);
});

test("picking every plant pays the snapshotted reward and the next chore is feed", () => {
  const opened = offeredHarvest();
  const offer = opened.chores.offer;
  if (offer.phase !== "offered" || offer.chore !== "harvest") {
    throw new Error("expected a harvest offer");
  }
  const shares = Array.from({ length: offer.plantCount }, (_, index) =>
    pickShareCents(offer.rewardCents, offer.plantCount, index),
  );
  expect(shares.reduce((total, share) => total + share, 0)).toBe(offer.rewardCents);
  let state = opened;
  const events = [];
  for (let plant = offer.plantCount - 1; plant >= 0; plant -= 1) {
    const picked = pickPlant(state, plant);
    events.push(...picked.events);
    state = picked.state;
  }
  expect(events.map((event) => event.kind)).toEqual(["started", "completed"]);
  expect(events[0]).toMatchObject({ chore: "harvest", reward: offer.rewardCents });
  expect(events[1]).toMatchObject({ kind: "completed", reward: offer.rewardCents });
  expect(state.moneyCents - opened.moneyCents).toBe(offer.rewardCents);
  expect(state.chores.offer).toMatchObject({ phase: "charging", next: "feed", id: 2 });
  expect(pickPlant(state, 0).state).toBe(state);
});

test("a repeated pick does not pay twice", () => {
  const opened = offeredHarvest();
  const once = pickPlant(opened, 0);
  const twice = pickPlant(once.state, 0);
  expect(twice.state).toBe(once.state);
  expect(twice.events).toEqual([]);
  expect(once.state.moneyCents).toBeGreaterThan(opened.moneyCents);
});

test("an ignored harvest expires with no pay and the hens are next", () => {
  const opened = offeredHarvest();
  const waiting = tickChores(opened, chores.expireMs - 1);
  expect(waiting.state.chores.offer.phase).toBe("offered");
  const expired = tickChores(waiting.state, 1);
  expect(expired.event).toEqual({ kind: "expired", id: 1, chore: "harvest", reward: 0 });
  expect(expired.state.moneyCents).toBe(opened.moneyCents);
  expect(expired.state.chores.offer).toMatchObject({ phase: "charging", next: "feed" });
});

test("partial picks stay in the purse when the plants settle", () => {
  const opened = offeredHarvest();
  const offer = opened.chores.offer;
  if (offer.phase !== "offered" || offer.chore !== "harvest") {
    throw new Error("expected a harvest offer");
  }
  const first = pickPlant(opened, 1).state;
  const second = pickPlant(first, 4).state;
  const paid = second.moneyCents - opened.moneyCents;
  expect(paid).toBe(
    pickShareCents(offer.rewardCents, offer.plantCount, 0) + pickShareCents(offer.rewardCents, offer.plantCount, 1),
  );
  const expired = tickChores(second, chores.expireMs);
  expect(expired.event).toMatchObject({ kind: "expired", chore: "harvest", reward: paid });
  expect(expired.state.moneyCents).toBe(second.moneyCents);
});

test("feed then gather pays the full reward and a second scatter does nothing", () => {
  const harvested = clearChore(offeredHarvest());
  const opened = tickChores(harvested, choreGapForSeed(2));
  expect(opened.event).toMatchObject({ kind: "offered", chore: "feed" });
  const started = feedHens(opened.state);
  expect(started.events).toEqual([
    {
      kind: "started",
      id: 2,
      chore: "feed",
      reward: opened.event?.kind === "offered" ? opened.event.reward : 0,
    },
  ]);
  expect(gatherEgg(started.state, 0).state).toBe(started.state);
  const ready = tickChores(started.state, chores.feedBeatMs);
  expect(ready.event).toBeNull();
  if (ready.state.chores.offer.phase !== "feeding") {
    throw new Error("expected the hens to be fed");
  }
  let state = ready.state;
  const events = [];
  for (let egg = 0; egg < ready.state.chores.offer.eggCount; egg += 1) {
    const gathered = gatherEgg(state, egg);
    events.push(...gathered.events);
    state = gathered.state;
  }
  expect(feedHens(started.state).state).toBe(started.state);
  expect(events.map((event) => event.kind)).toEqual(["completed"]);
  expect(state.moneyCents - opened.state.moneyCents).toBe(ready.state.chores.offer.rewardCents);
  expect(state.chores.offer).toMatchObject({ phase: "charging", next: "harvest" });
});

test("advance and offline leave the chore clock where it is", () => {
  const opened = offeredHarvest();
  const later = advance(opened, 600);
  expect(later.chores).toEqual(opened.chores);
  expect(later.moneyCents).toBe(advance(initialState(), 600).moneyCents);
  const away = computeOffline({ state: opened, lastSeenAt: 0, now: 8 * 3_600_000 });
  expect(away.state.chores).toEqual(opened.chores);
  expect(tickChores(opened, 0).state).toBe(opened);
  expect(tickChores(opened, Number.NaN).state).toBe(opened);
});

test("a ready mini-game holds a due chore, and a chore holds a due mini-game", () => {
  const ready = tickMiniGames(initialState(), 396_209).state;
  const charging = initialState().chores.offer;
  if (charging.phase !== "charging") {
    throw new Error("expected the chore clock to be charging");
  }
  const gap = charging.gapMs;
  const due = {
    ...ready,
    chores: {
      seed: 1,
      offer: { phase: "charging" as const, elapsedMs: gap - 1, gapMs: gap, next: "harvest" as const, id: 1 },
    },
  };
  const held = tickPlay(due, 5_000);
  expect(held.chore).toBeNull();
  expect(held.state.chores.offer).toMatchObject({ phase: "charging", elapsedMs: gap });
  const hunting = openMiniGame(held.state).state;
  const ended = tickMiniGames(hunting, 20_000).state;
  expect(ended.chores.offer.phase).toBe("charging");
  if (ended.chores.offer.phase !== "charging") {
    return;
  }
  expect(ended.chores.offer.gapMs - ended.chores.offer.elapsedMs).toBeGreaterThanOrEqual(chores.quietMs);

  const harvest = offeredHarvest();
  const miniOffer = harvest.miniGames.offer;
  if (miniOffer.phase !== "charging") {
    throw new Error("expected the mini-game clock to be charging");
  }
  const miniGap = miniOffer.gapMs;
  const bothDue = {
    ...harvest,
    miniGames: {
      ...harvest.miniGames,
      offer: {
        phase: "charging" as const,
        elapsedMs: miniGap,
        gapMs: miniGap,
        next: "egg_hunt" as const,
        id: 1,
      },
    },
  };
  const cleared = clearChore(bothDue);
  expect(cleared.miniGames.offer.phase).toBe("charging");
  if (cleared.miniGames.offer.phase !== "charging") {
    return;
  }
  expect(cleared.miniGames.offer.gapMs - cleared.miniGames.offer.elapsedMs).toBeGreaterThanOrEqual(chores.quietMs);
});

test("when both clocks are due, the mini-game takes the screen", () => {
  const state: GameState = {
    ...initialState(),
    miniGames: {
      ...initialState().miniGames,
      offer: { phase: "charging", elapsedMs: 999, gapMs: 1_000, next: "egg_hunt", id: 1 },
    },
    chores: {
      seed: 1,
      offer: { phase: "charging", elapsedMs: 999, gapMs: 1_000, next: "harvest", id: 1 },
    },
  };
  const played = tickPlay(state, 5);
  expect(played.mini).toBeNull();
  expect(played.state.miniGames.offer.phase).toBe("ready");
  expect(played.state.chores.offer).toMatchObject({ phase: "charging", elapsedMs: 1_000 });
});

test("each chore type returns every 3 to 6 minutes when the player clears it", () => {
  let state = initialState();
  let time = 0;
  const at: { time: number; chore: ChoreId }[] = [];
  const horizon = 40 * 60 * 1000;
  while (time < horizon) {
    const ticked = tickChores(state, 1_000);
    state = ticked.state;
    time += 1_000;
    if (ticked.event?.kind !== "offered") {
      continue;
    }
    at.push({ time, chore: ticked.event.chore });
    state = clearChore(state);
  }
  expect(at[0]).toEqual({ time: 177_000, chore: "harvest" });
  for (let i = 1; i < at.length; i += 1) {
    const current = at[i];
    const previous = at[i - 1];
    if (current === undefined || previous === undefined) {
      continue;
    }
    expect(current.chore).not.toBe(previous.chore);
    const gap = current.time - previous.time;
    expect(gap).toBeGreaterThanOrEqual(chores.minGapMs);
    expect(gap).toBeLessThanOrEqual(chores.maxGapMs + 1_000);
  }
  const harvests = at.filter((offer) => offer.chore === "harvest").map((offer) => offer.time);
  expect(harvests.length).toBeGreaterThanOrEqual(4);
  for (let i = 1; i < harvests.length; i += 1) {
    const current = harvests[i];
    const previous = harvests[i - 1];
    if (current === undefined || previous === undefined) {
      continue;
    }
    const gap = current - previous;
    expect(gap).toBeGreaterThanOrEqual(2 * chores.minGapMs);
    expect(gap).toBeLessThanOrEqual(2 * chores.maxGapMs + 2_000);
  }
});

test("a harvest in progress saves as the next charging clock and keeps the coins", () => {
  const opened = offeredHarvest();
  const picked = pickPlant(opened, 0).state;
  const parsed = parseSave(serializeSave({ state: picked, lastSeenAt: 12 }));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.version).toBe(4);
  expect(parsed.save.state.moneyCents).toBe(picked.moneyCents);
  expect(parsed.save.state.chores.offer.phase).toBe("charging");
  expect(parsed.save.state.chores.offer).toMatchObject({ next: "feed" });
  expect(JSON.parse(serializeSave({ state: picked, lastSeenAt: 12 })).state.chores.offer.phase).toBe("charging");
});
