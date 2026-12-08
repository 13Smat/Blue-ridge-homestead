import { expect, test } from "vitest";
import { advance, initialState } from "./index.ts";
import type { GameState } from "./index.ts";

function stateWith(patch: Partial<GameState>): GameState {
  return { ...initialState(), ...patch };
}

function customerVisit(patch: Partial<GameState>): GameState {
  return advance(stateWith({ customerProgressMs: 5_000, ...patch }), 1);
}

test("the starting homestead earns about $12 a minute", () => {
  const state = initialState();
  expect(advance(state, 60).moneyCents).toBe(1_100);
  expect(advance(state, 600).moneyCents).toBe(11_900);
  expect(state).toEqual(initialState());
});

test("advance is deterministic and step size does not change the result", () => {
  expect(advance(initialState(), 600)).toEqual(advance(initialState(), 600));

  let stepped = initialState();
  for (let i = 0; i < 60; i++) {
    stepped = advance(stepped, 1);
  }
  expect(stepped).toEqual(advance(initialState(), 60));
});

test("a partial second waits for the rest of the second", () => {
  const partial = advance(initialState(), 0.4);
  expect(partial.moneyCents).toBe(0);
  expect(partial.beds).toEqual([{ crop: "beans", progressMs: 0 }]);
  expect(partial.stepRemainderMs).toBe(400);
  expect(advance(partial, 0.6)).toEqual(advance(initialState(), 1));
});

test.each([0, -1, NaN, Infinity])("advancing %s seconds changes nothing", (seconds) => {
  const state = initialState();
  expect(advance(state, seconds)).toEqual(state);
});

test("a full pantry wastes the harvest but hens still lay", () => {
  const next = advance(
    stateWith({
      pantry: { beans: 60, corn: 0, squash: 0 },
      beds: [{ crop: "beans", progressMs: 19_000 }],
      eggProgressMs: 59_000,
    }),
    1,
  );
  expect(next.pantry).toEqual({ beans: 60, corn: 0, squash: 0 });
  expect(next.eggs).toBe(1);
  expect(next.eggProgressMs).toBe(1_000);
  expect(next.beds).toEqual([{ crop: "beans", progressMs: 0 }]);
});

test("a harvest fills only the room left in the pantry", () => {
  const next = advance(
    stateWith({
      pantry: { beans: 59, corn: 0, squash: 0 },
      beds: [{ crop: "beans", progressMs: 19_000 }],
    }),
    1,
  );
  expect(next.pantry).toEqual({ beans: 60, corn: 0, squash: 0 });
  expect(next.beds).toEqual([{ crop: "beans", progressMs: 0 }]);
});

test("eggs do not count toward the pantry cap", () => {
  const next = advance(
    stateWith({
      eggs: 40,
      pantry: { beans: 58, corn: 0, squash: 0 },
      beds: [{ crop: "beans", progressMs: 19_000 }],
    }),
    1,
  );
  expect(next.pantry).toEqual({ beans: 60, corn: 0, squash: 0 });
  expect(next.eggs).toBe(40);
});

test("a customer buys the two most valuable items first", () => {
  expect(customerVisit({ eggs: 3, pantry: { beans: 5, corn: 5, squash: 5 } })).toMatchObject({
    eggs: 1,
    pantry: { beans: 5, corn: 5, squash: 5 },
    moneyCents: 600,
    customerProgressMs: 0,
  });
  expect(customerVisit({ eggs: 1, pantry: { beans: 1, corn: 1, squash: 1 } })).toMatchObject({
    eggs: 0,
    pantry: { beans: 1, corn: 1, squash: 0 },
    moneyCents: 500,
  });
  expect(customerVisit({ pantry: { beans: 5, corn: 1, squash: 0 } })).toMatchObject({
    pantry: { beans: 4, corn: 0, squash: 0 },
    moneyCents: 250,
  });
});

test("a customer takes at most two items", () => {
  expect(customerVisit({ pantry: { beans: 5, corn: 0, squash: 0 } })).toMatchObject({
    pantry: { beans: 3, corn: 0, squash: 0 },
    moneyCents: 200,
  });
});

test("a customer at an empty stand buys nothing", () => {
  expect(customerVisit({})).toMatchObject({ moneyCents: 0, customerProgressMs: 0 });
});

test("a customer can buy beans harvested in the same second", () => {
  expect(customerVisit({ beds: [{ crop: "beans", progressMs: 19_000 }] })).toMatchObject({
    pantry: { beans: 0, corn: 0, squash: 0 },
    moneyCents: 200,
    beds: [{ crop: "beans", progressMs: 0 }],
  });
});
