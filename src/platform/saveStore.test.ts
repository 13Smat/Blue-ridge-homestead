import { expect, test } from "vitest";
import { initialState, parseSave } from "../sim/index.ts";
import { BACKUP_KEY, SAVE_KEY, loadGame, localStorageSaveStore } from "./saveStore.ts";
import type { SaveStore } from "./saveStore.ts";

function memory(): { store: SaveStore; writes: string[] } {
  let value: string | null = null;
  const writes: string[] = [];
  return {
    writes,
    store: {
      load() {
        return value;
      },
      save(next) {
        writes.push(next);
        value = next;
      },
    },
  };
}

test("localStorageSaveStore reads and writes one key", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
  const save = localStorageSaveStore(storage, SAVE_KEY);
  const backup = localStorageSaveStore(storage, BACKUP_KEY);
  expect(save.load()).toBeNull();
  save.save("homestead");
  expect(save.load()).toBe("homestead");
  expect(backup.load()).toBeNull();
});

test("a missing save starts fresh and writes nothing", () => {
  const primary = memory();
  const backup = memory();
  const loaded = loadGame({ store: primary.store, backup: backup.store, now: 25 });
  expect(loaded.fresh).toBe(true);
  expect(loaded.persist).toBe(true);
  expect(loaded.lastSeenAt).toBe(25);
  expect(loaded.state.upgrades).toEqual(initialState().upgrades);
  expect(primary.writes).toEqual([]);
  expect(backup.writes).toEqual([]);
});

test("a valid save is returned and nothing is written", () => {
  const primary = memory();
  primary.store.save(
    JSON.stringify({ version: 1, lastSeenAt: 70, state: { ...initialState(), moneyCents: 400 } }),
  );
  primary.writes.length = 0;
  const backup = memory();
  const loaded = loadGame({ store: primary.store, backup: backup.store, now: 90 });
  expect(loaded.fresh).toBe(false);
  expect(loaded.lastSeenAt).toBe(70);
  expect(loaded.state.moneyCents).toBe(400);
  expect(primary.writes).toEqual([]);
  expect(backup.writes).toEqual([]);
});

test("corrupt json is backed up and replaced with a fresh save", () => {
  const primary = memory();
  primary.store.save("{not json");
  primary.writes.length = 0;
  const backup = memory();
  const loaded = loadGame({ store: primary.store, backup: backup.store, now: 30 });
  expect(backup.writes).toEqual(["{not json"]);
  expect(loaded.fresh).toBe(true);
  expect(loaded.persist).toBe(true);
  expect(loaded.state.upgrades).toEqual(initialState().upgrades);
  expect(primary.writes).toHaveLength(1);
  const replaced = parseSave(primary.store.load() ?? "");
  expect(replaced.kind).toBe("ok");
  const again = loadGame({ store: primary.store, backup: backup.store, now: 31 });
  expect(again.fresh).toBe(false);
  expect(backup.writes).toEqual(["{not json"]);
  expect(primary.writes).toHaveLength(1);
});

test("a newer version is backed up the same way", () => {
  const raw = JSON.stringify({ version: 99, lastSeenAt: 1, state: initialState() });
  const primary = memory();
  primary.store.save(raw);
  primary.writes.length = 0;
  const backup = memory();
  const loaded = loadGame({ store: primary.store, backup: backup.store, now: 8 });
  expect(loaded.fresh).toBe(true);
  expect(backup.writes).toEqual([raw]);
  expect(parseSave(primary.store.load() ?? "").kind).toBe("ok");
});

test("a backup failure leaves the primary unchanged", () => {
  const primary = memory();
  primary.store.save("{not json");
  primary.writes.length = 0;
  const backup: SaveStore = {
    load() {
      return null;
    },
    save() {
      throw new Error("full");
    },
  };
  const loaded = loadGame({ store: primary.store, backup, now: 4 });
  expect(loaded.fresh).toBe(true);
  expect(loaded.persist).toBe(false);
  expect(primary.store.load()).toBe("{not json");
  expect(primary.writes).toEqual([]);
});
