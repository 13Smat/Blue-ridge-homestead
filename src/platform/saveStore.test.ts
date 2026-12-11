import { expect, test } from "vitest";
import { initialState, openMiniGame, parseSave, serializeSave, tapEgg, tickMiniGames } from "../sim/index.ts";
import { BACKUP_KEY, SAVE_KEY, dataModuleSaveStores, loadGame, localStorageSaveStore } from "./saveStore.ts";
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

type Recorded = { key: string; value: string };

function recordingStore(initial?: Map<string, string>): {
  storage: Pick<Storage, "getItem" | "setItem">;
  writes: Recorded[];
} {
  const values = initial ?? new Map<string, string>();
  const writes: Recorded[] = [];
  return {
    writes,
    storage: {
      getItem(key) {
        return values.get(key) ?? null;
      },
      setItem(key, value) {
        writes.push({ key, value });
        values.set(key, value);
      },
    },
  };
}

test("the data module store writes both keys only to the data module", () => {
  const data = recordingStore();
  const fallback = recordingStore();
  const stores = dataModuleSaveStores({ data: data.storage, fallback: fallback.storage });
  expect(stores.store.load()).toBeNull();
  expect(stores.backup.load()).toBeNull();
  stores.store.save("homestead");
  stores.backup.save("copy");
  expect(data.writes).toEqual([
    { key: SAVE_KEY, value: "homestead" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
  expect(fallback.writes).toEqual([]);
  expect(stores.store.load()).toBe("homestead");
  expect(stores.backup.load()).toBe("copy");
});

test("a data module throw falls back to localStorage for both keys", () => {
  const dataWrites: Recorded[] = [];
  const fallback = recordingStore();
  const stores = dataModuleSaveStores({
    data: {
      getItem() {
        const error = new Error("dataModuleDisabled");
        error.name = "dataModuleDisabled";
        throw error;
      },
      setItem(key, value) {
        dataWrites.push({ key, value });
      },
    },
    fallback: fallback.storage,
  });
  expect(stores.store.load()).toBeNull();
  stores.store.save("homestead");
  stores.backup.save("copy");
  expect(dataWrites).toEqual([]);
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "homestead" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
  expect(stores.store.load()).toBe("homestead");
  expect(stores.backup.load()).toBe("copy");
});

test("a later data module write failure keeps both keys on the fallback", () => {
  const fallback = recordingStore(new Map([[SAVE_KEY, "cloud"]]));
  let allowWrite = true;
  const stores = dataModuleSaveStores({
    data: {
      getItem(key) {
        return key === SAVE_KEY ? "cloud" : null;
      },
      setItem() {
        if (!allowWrite) {
          const error = new Error("dataModuleDisabled");
          error.name = "dataModuleDisabled";
          throw error;
        }
      },
    },
    fallback: fallback.storage,
  });
  expect(stores.store.load()).toBe("cloud");
  allowWrite = false;
  stores.store.save("local");
  stores.backup.save("copy");
  expect(fallback.writes).toEqual([
    { key: SAVE_KEY, value: "local" },
    { key: BACKUP_KEY, value: "copy" },
  ]);
  expect(stores.backup.load()).toBe("copy");
});

test("a throw from both stores leaves load empty and save quiet", () => {
  const stores = dataModuleSaveStores({
    data: {
      getItem() {
        throw new Error("dataModuleDisabled");
      },
      setItem() {
        throw new Error("dataModuleDisabled");
      },
    },
    fallback: {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    },
  });
  expect(stores.store.load()).toBeNull();
  expect(() => {
    stores.store.save("homestead");
    stores.backup.save("copy");
  }).not.toThrow();
});

test("a version 4 save round-trips through the data module", () => {
  const ready = tickMiniGames(initialState(), 396_209).state;
  const hunting = tickMiniGames(tapEgg(openMiniGame(ready).state, 0), 1_000).state;
  const raw = serializeSave({ state: hunting, lastSeenAt: 10 });
  const data = recordingStore();
  const fallback = recordingStore();
  const stores = dataModuleSaveStores({ data: data.storage, fallback: fallback.storage });
  stores.store.save(raw);
  const loaded = loadGame({ store: stores.store, backup: stores.backup, now: 20 });
  expect(loaded.fresh).toBe(false);
  expect(loaded.lastSeenAt).toBe(10);
  expect(loaded.state.eggs).toBe(hunting.eggs);
  expect(loaded.state.miniGames).toEqual(hunting.miniGames);
  expect(data.storage.getItem(SAVE_KEY)).toBe(raw);
  expect(fallback.writes).toEqual([]);
});

test("a version 1 save in the data module loads as version 4 with the initial offer", () => {
  const saved: Record<string, unknown> = { ...initialState(), moneyCents: 50 };
  delete saved.miniGames;
  delete saved.eggHunt;
  delete saved.chores;
  const raw = JSON.stringify({ version: 1, lastSeenAt: 40, state: saved });
  const data = recordingStore();
  const fallback = recordingStore();
  const stores = dataModuleSaveStores({ data: data.storage, fallback: fallback.storage });
  stores.store.save(raw);
  const loaded = loadGame({ store: stores.store, backup: stores.backup, now: 90 });
  expect(loaded.fresh).toBe(false);
  expect(loaded.state.moneyCents).toBe(50);
  expect(loaded.state.miniGames).toEqual(initialState().miniGames);
  expect(loaded.state.chores).toEqual(initialState().chores);
  expect(fallback.writes).toEqual([]);
  stores.store.save(serializeSave({ state: loaded.state, lastSeenAt: loaded.lastSeenAt }));
  const migrated = parseSave(data.storage.getItem(SAVE_KEY) ?? "");
  expect(migrated.kind).toBe("ok");
  if (migrated.kind !== "ok") return;
  expect(migrated.save.version).toBe(4);
  expect(migrated.save.state.moneyCents).toBe(50);
  expect(migrated.save.state.miniGames).toEqual(initialState().miniGames);
  expect(migrated.save.state.chores).toEqual(initialState().chores);
});
