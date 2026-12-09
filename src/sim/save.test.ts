import { expect, test } from "vitest";
import { initialState, openEggHunt, parseSave, serializeSave, tapEgg, tickEggHunt } from "./index.ts";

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
  expect(parsed.save.version).toBe(2);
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
  expect(JSON.parse(raw)).toEqual({ version: 2, lastSeenAt: 5, state });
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

test("a version 1 homestead with no clutch clock loads at the initial hunt", () => {
  const saved: Record<string, unknown> = { ...initialState(), moneyCents: 50 };
  delete saved.eggHunt;
  const parsed = parseSave(document(saved, 40, 1));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.version).toBe(2);
  expect(parsed.save.state.moneyCents).toBe(50);
  expect(parsed.save.state.beds).toEqual(initialState().beds);
  expect(parsed.save.state.eggHunt).toEqual(initialState().eggHunt);
  const again = parseSave(serializeSave(parsed.save));
  expect(again.kind).toBe("ok");
  if (again.kind !== "ok") {
    return;
  }
  expect(again.save.version).toBe(2);
  expect(again.save.state.eggHunt).toEqual(initialState().eggHunt);
});

test("a hunt in progress survives a save round trip", () => {
  const ready = tickEggHunt(initialState(), 396_209).state;
  const hunting = tickEggHunt(tapEgg(openEggHunt(ready).state, 0), 1_000).state;
  const parsed = parseSave(serializeSave({ state: hunting, lastSeenAt: 10 }));
  expect(parsed.kind).toBe("ok");
  if (parsed.kind !== "ok") {
    return;
  }
  expect(parsed.save.state.eggHunt).toEqual(hunting.eggHunt);
  expect(parsed.save.state.eggs).toBe(hunting.eggs);
});

test("broken json is corrupt and a newer version is newer", () => {
  expect(parseSave("{not json").kind).toBe("corrupt");
  expect(parseSave(document(initialState(), 1, 3)).kind).toBe("newer");
  expect(parseSave(document(initialState(), 1, 0)).kind).toBe("corrupt");
  expect(parseSave(document(initialState(), 1, 1.5)).kind).toBe("corrupt");
  const newer = parseSave('  { "version": 3 }');
  expect(newer.kind).toBe("newer");
  if (newer.kind === "newer") {
    expect(newer.raw).toBe('  { "version": 3 }');
  }
});
