import { expect, test } from "vitest";
import { initialState, openMiniGame, parseSave, serializeSave, tapEgg, tickMiniGames } from "./index.ts";

function document(state: unknown, lastSeenAt = 40, version: unknown = 1): string {
  return JSON.stringify({ version, lastSeenAt, state });
}

test("a round trip keeps the homestead, the clock, and every upgrade level", () => {
  const state = initialState();
  const parsed = parseSave(serializeSave({ state, lastSeenAt: 80 }));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.version).toBe(4);
  expect(parsed.save.lastSeenAt).toBe(80);
  expect(parsed.save.state.moneyCents).toBe(state.moneyCents);
  expect(parsed.save.state.pantry).toEqual(state.pantry);
  expect(parsed.save.state.beds).toEqual(state.beds);
  expect(parsed.save.state.upgrades).toEqual(state.upgrades);
});

test("serialize writes the state it was given", () => {
  const state = {
    ...initialState(),
    upgrades: { ...initialState().upgrades, bed: 2 },
  };
  const raw = serializeSave({ state, lastSeenAt: 5 });
  expect(JSON.parse(raw)).toEqual({ version: 4, lastSeenAt: 5, state });
});

test("a saved bed level survives a second parse and missing levels stay at the initial zero", () => {
  const raw = document({ ...initialState(), upgrades: { bed: 2 } });
  const parsed = parseSave(raw);
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.upgrades).toEqual({ ...initialState().upgrades, bed: 2 });
  const again = parseSave(serializeSave(parsed.save));
  expect(again.kind).toBe("ok");
  if (again.kind !== "ok") {
    return;
  }
  expect(again.save.state.upgrades.bed).toBe(2);
  expect(again.save.state.upgrades.cellar).toBe(0);
});

test("a save with no upgrades map fills every level from the initial homestead", () => {
  const saved: Record<string, unknown> = { ...initialState() };
  delete saved.upgrades;
  const parsed = parseSave(document(saved));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.upgrades).toEqual(initialState().upgrades);
});

test("an old save without a season clock loads at zero", () => {
  const saved: Record<string, unknown> = { ...initialState(), moneyCents: 50 };
  delete saved.seasonClock;
  const parsed = parseSave(document(saved));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.moneyCents).toBe(50);
  expect(parsed.save.state.seasonClock).toBe(0);
});

test("money and a future field are kept, and a bad number falls back to the initial value", () => {
  const parsed = parseSave(document({ moneyCents: 50, seasonClock: 12, hens: "2" }));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.moneyCents).toBe(50);
  expect(parsed.save.state.seasonClock).toBe(12);
  expect(parsed.save.state.hens).toBe(initialState().hens);
  expect(parsed.save.state.upgrades).toEqual(initialState().upgrades);
  expect(parsed.save.state.beds).toEqual(initialState().beds);
});

test("a bad bed keeps the valid part", () => {
  const parsed = parseSave(
    document({
      beds: [{ crop: "nope", progressMs: 25 }, "row"],
    }),
  );
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.beds).toEqual([
    { crop: initialState().beds[0]?.crop, progressMs: 25 },
    { crop: initialState().beds[0]?.crop, progressMs: initialState().beds[0]?.progressMs },
  ]);
});

test("a version 1, 2, or 3 homestead with no clutch clock loads at the initial offer", () => {
  for (const version of [1, 2, 3]) {
    const saved: Record<string, unknown> = { ...initialState(), moneyCents: 50 };
    delete saved.miniGames;
    delete saved.eggHunt;
    delete saved.chores;
    const parsed = parseSave(document(saved, 40, version));
    expect(parsed.kind).toBe("ok");
    if (parsed.kind !== "ok") {
      return;
    }
    expect(parsed.save.version).toBe(4);
    expect(parsed.save.state.moneyCents).toBe(50);
    expect(parsed.save.state.beds).toEqual(initialState().beds);
    expect(parsed.save.state.miniGames).toEqual(initialState().miniGames);
    expect(parsed.save.state.chores).toEqual(initialState().chores);
    expect(JSON.parse(serializeSave(parsed.save)).state.eggHunt).toBeUndefined();
    const again = parseSave(serializeSave(parsed.save));
    expect(again.kind).toBe("ok");
    if (again.kind !== "ok") {
      return;
    }
    expect(again.save.version).toBe(4);
    expect(again.save.state.miniGames).toEqual(initialState().miniGames);
    expect(again.save.state.chores).toEqual(initialState().chores);
  }
});

test("a version 2 hunt that is waiting or in progress becomes the egg hunt offer", () => {
  const charging = legacyHunt({ phase: "charging", elapsedMs: 12_000, gapMs: 396_209, seed: 4 }, 2);
  const ready = legacyHunt({ phase: "ready", seed: 4 }, 2);
  const hunting = legacyHunt(
    {
      phase: "hunting",
      elapsedMs: 1_000,
      seed: 4,
      spots: [{ id: 0, x: 10, y: 20, appearMs: 0, golden: true }],
      tapped: [0],
    },
    2,
  );
  expect(offerOf(charging)).toEqual({
    phase: "charging",
    elapsedMs: 12_000,
    gapMs: 396_209,
    next: "egg_hunt",
    id: 4,
  });
  expect(gamesOf(charging).eggSeed).toBe(4);
  expect(offerOf(ready)).toEqual({ phase: "ready", game: "egg_hunt", id: 4, seed: 4 });
  expect(offerOf(hunting)).toMatchObject({ phase: "hunting", id: 4, seed: 4, elapsedMs: 1_000, tapped: [0] });
  const again = parseSave(serializeSave(okSave(hunting)));
  expect(again.kind).toBe("ok");
  if (again.kind !== "ok") {
    return;
  }
  expect(again.save.state.miniGames).toEqual(gamesOf(hunting));
  expect(JSON.parse(serializeSave(again.save)).state.eggHunt).toBeUndefined();
});

test("a hunt in progress survives a save round trip", () => {
  const ready = tickMiniGames(initialState(), 396_209).state;
  const hunting = tickMiniGames(tapEgg(openMiniGame(ready).state, 0), 1_000).state;
  const parsed = parseSave(serializeSave({ state: hunting, lastSeenAt: 10 }));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.miniGames).toEqual(hunting.miniGames);
  expect(parsed.save.state.eggs).toBe(hunting.eggs);
});

test("broken json is corrupt and a newer version is newer", () => {
  expect(parseSave("{not json").kind).toBe("corrupt");
  expect(parseSave(document(initialState(), 1, 5)).kind).toBe("newer");
  expect(parseSave(document(initialState(), 1, 0)).kind).toBe("corrupt");
  expect(parseSave(document(initialState(), 1, 1.5)).kind).toBe("corrupt");
  const newer = parseSave('  { "version": 5 }');
  expect(newer.kind).toBe("newer");
  if (newer.kind === "newer") {
    expect(newer.raw).toBe('  { "version": 5 }');
  }
});

function legacyHunt(eggHunt: unknown, version: number) {
  const saved: Record<string, unknown> = { ...initialState(), eggHunt };
  delete saved.miniGames;
  return parseSave(document(saved, 40, version));
}

function offerOf(parsed: ReturnType<typeof parseSave>) {
  if (parsed.kind !== "ok") {
    throw new Error("expected a save");
  }
  return parsed.save.state.miniGames.offer;
}

function gamesOf(parsed: ReturnType<typeof parseSave>) {
  if (parsed.kind !== "ok") {
    throw new Error("expected a save");
  }
  return parsed.save.state.miniGames;
}

function okSave(parsed: ReturnType<typeof parseSave>) {
  if (parsed.kind !== "ok") {
    throw new Error("expected a save");
  }
  return parsed.save;
}
