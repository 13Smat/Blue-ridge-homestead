import { freshState, parseSave, serializeSave } from "../sim/save.ts";
import type { PersistedGameState } from "../sim/save.ts";

export interface SaveStore {
  load(): string | null;
  save(value: string): void;
}

export const SAVE_KEY = "brh.save";
export const BACKUP_KEY = "brh.save.bak";

export function localStorageSaveStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  key: string,
): SaveStore {
  return {
    load() {
      return storage.getItem(key);
    },
    save(value) {
      storage.setItem(key, value);
    },
  };
}

export function dataModuleSaveStores(input: {
  data: Pick<Storage, "getItem" | "setItem">;
  fallback: Pick<Storage, "getItem" | "setItem">;
}): { store: SaveStore; backup: SaveStore } {
  let useFallback = false;

  const readFallback = (key: string): string | null => {
    try {
      return input.fallback.getItem(key);
    } catch {
      return null;
    }
  };

  const writeFallback = (key: string, value: string): void => {
    try {
      input.fallback.setItem(key, value);
    } catch {
      return;
    }
  };

  const load = (key: string): string | null => {
    if (useFallback) return readFallback(key);
    try {
      return input.data.getItem(key);
    } catch {
      useFallback = true;
      return readFallback(key);
    }
  };

  const save = (key: string, value: string): void => {
    if (useFallback) {
      writeFallback(key, value);
      return;
    }
    try {
      input.data.setItem(key, value);
    } catch {
      useFallback = true;
      writeFallback(key, value);
    }
  };

  return {
    store: {
      load: () => load(SAVE_KEY),
      save: (value) => {
        save(SAVE_KEY, value);
      },
    },
    backup: {
      load: () => load(BACKUP_KEY),
      save: (value) => {
        save(BACKUP_KEY, value);
      },
    },
  };
}

export type LoadedGame = {
  state: PersistedGameState;
  lastSeenAt: number;
  fresh: boolean;
  persist: boolean;
};

export function loadGame(input: { store: SaveStore; backup: SaveStore; now: number }): LoadedGame {
  const raw = input.store.load();
  if (raw === null) {
    return { ...freshState(input.now), fresh: true, persist: true };
  }
  const parsed = parseSave(raw);
  if (parsed.kind === "ok") {
    return {
      state: parsed.save.state,
      lastSeenAt: parsed.save.lastSeenAt,
      fresh: false,
      persist: true,
    };
  }
  try {
    input.backup.save(parsed.raw);
  } catch {
    return { ...freshState(input.now), fresh: true, persist: false };
  }
  const recovered = freshState(input.now);
  input.store.save(serializeSave(recovered));
  return { ...recovered, fresh: true, persist: true };
}
