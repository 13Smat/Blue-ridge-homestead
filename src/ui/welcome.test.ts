import { expect, test } from "vitest";
import { BACKUP_KEY, SAVE_KEY, loadGame, localStorageSaveStore } from "../platform/index.ts";
import type { LoadedGame, SaveStore } from "../platform/index.ts";
import { computeOffline, initialState, serializeSave } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { formatMoney } from "./present.ts";
import { bootSession, formatAway, publishOfflineReturn, welcomeLine } from "./welcome.ts";
import type { WelcomeReceipt } from "./welcome.ts";

function memoryStore(): { storage: Pick<Storage, "getItem" | "setItem">; store: SaveStore } {
  const values = new Map<string, string>();
  const storage = {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
  return { storage, store: localStorageSaveStore(storage, SAVE_KEY) };
}

function loadAt(state: GameState | null, lastSeenAt: number, now: number): LoadedGame {
  const primary = memoryStore();
  if (state !== null) {
    primary.store.save(serializeSave({ state, lastSeenAt }));
  }
  const backup = localStorageSaveStore(primary.storage, BACKUP_KEY);
  return loadGame({ store: primary.store, backup, now });
}

function stocked(): GameState {
  return { ...initialState(), pantry: { beans: 4, corn: 0, squash: 0 } };
}

test("a fresh load stays quiet even when lastSeenAt is stale", () => {
  const loaded = loadAt(null, 0, 50);
  const stale = { ...loaded, lastSeenAt: 0 };
  const result = bootSession(stale, 50 + (3 * 3600 + 5 * 60) * 1000);
  expect(loaded.fresh).toBe(true);
  expect(result.receipt).toBeNull();
  expect(result.state).toBe(stale.state);
  expect(result.state.moneyCents).toBe(0);
});

test("a short absence credits earnings and hides the panel", () => {
  const lastSeenAt = 5_000;
  const now = lastSeenAt + 60_000;
  const loaded = loadAt(stocked(), lastSeenAt, lastSeenAt);
  const result = bootSession(loaded, now);
  const offline = computeOffline({ state: loaded.state, lastSeenAt, now });
  expect(result.receipt).toBeNull();
  expect(offline.showPanel).toBe(false);
  expect(result.state.moneyCents).toBe(offline.state.moneyCents);
  expect(result.state.moneyCents).toBeGreaterThan(loaded.state.moneyCents);
});

test("an absence of zero seconds stays quiet", () => {
  const lastSeenAt = 8_000;
  const loaded = loadAt(stocked(), lastSeenAt, lastSeenAt);
  const result = bootSession(loaded, lastSeenAt);
  expect(result.receipt).toBeNull();
  expect(result.state.moneyCents).toBe(loaded.state.moneyCents);
});

test("three hours and five minutes shows the away line and the offline payout", () => {
  const lastSeenAt = 1_000_000;
  const awaySeconds = 3 * 3600 + 5 * 60;
  const now = lastSeenAt + awaySeconds * 1000;
  const loaded = loadAt(initialState(), lastSeenAt, lastSeenAt);
  const result = bootSession(loaded, now);
  const offline = computeOffline({ state: loaded.state, lastSeenAt, now });
  expect(result.receipt).not.toBeNull();
  const receipt = result.receipt;
  if (receipt === null) {
    throw new Error("expected a welcome receipt");
  }
  expect(formatAway(awaySeconds)).toBe("3h 5m");
  expect(formatAway(120)).toBe("0h 2m");
  expect(formatAway(26 * 3600)).toBe("26h 0m");
  expect(formatAway(awaySeconds + 59)).toBe("3h 5m");
  expect(receipt.awaySeconds).toBe(awaySeconds);
  expect(receipt.payoutCents).toBe(offline.payout);
  expect(welcomeLine(receipt)).toBe(`While you were away (3h 5m): +${formatMoney(offline.payout)}`);
  expect(result.state.moneyCents).toBe(offline.state.moneyCents);
});

test("forty cents prints with a leading plus and the existing money format", () => {
  const receipt: WelcomeReceipt = { awaySeconds: 120, creditedSeconds: 12, payoutCents: 40 };
  expect(welcomeLine(receipt)).toBe("While you were away (0h 2m): +$0.40");
});

test("publishOfflineReturn sends one offline event per receipt", () => {
  const calls: Array<{ event: string; props: Record<string, number> }> = [];
  const track = (event: string, props: Record<string, number>) => {
    calls.push({ event, props });
  };
  const receipt: WelcomeReceipt = {
    awaySeconds: 11_100,
    creditedSeconds: 720,
    payoutCents: 1_200,
  };
  publishOfflineReturn(null, track);
  expect(calls).toEqual([]);
  publishOfflineReturn(receipt, track);
  expect(calls).toEqual([
    {
      event: "brh_offline_return",
      props: { away_seconds: 11_100, credited_seconds: 720, payout: 1_200 },
    },
  ]);
  publishOfflineReturn(
    { awaySeconds: 26 * 3600, creditedSeconds: 1_800, payoutCents: 40 },
    track,
  );
  expect(calls).toHaveLength(2);
  expect(calls[1]).toEqual({
    event: "brh_offline_return",
    props: { away_seconds: 26 * 3600, credited_seconds: 1_800, payout: 40 },
  });
});
