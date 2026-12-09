import { BACKUP_KEY, SAVE_KEY, dataModuleSaveStores, localStorageSaveStore } from "./saveStore.ts";
import type { SaveStore } from "./saveStore.ts";

const sdkUrl = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
const sdkLoadTimeoutMs = 4_000;

export type SdkLoadResult = "loaded" | "failed" | "timeout";

export type VisibilityPage = {
  readonly visibilityState: "visible" | "hidden" | "prerender";
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};

type Timer = (ms: number, fn: () => void) => () => void;

type KeyValue = Pick<Storage, "getItem" | "setItem">;

type Gameplay = {
  gameplayStart(): void;
  gameplayStop(): void;
};

export type CrazyGamesBootDeps = {
  readonly loadScript?: (url: string) => Promise<SdkLoadResult>;
  readonly readSdk?: () => unknown;
  readonly page?: VisibilityPage;
  readonly fallback?: KeyValue;
  readonly timeoutMs?: number;
  readonly setTimer?: Timer;
};

export type PortalSession = {
  readonly store: SaveStore;
  readonly backup: SaveStore;
  readonly markPlayable: () => void;
};

export async function bootCrazyGamesPortal(deps: CrazyGamesBootDeps = {}): Promise<PortalSession> {
  const fallback = deps.fallback ?? browserKeyValue() ?? memoryKeyValue();
  try {
    return await openSession(deps, fallback);
  } catch {
    return localSession(fallback);
  }
}

async function openSession(deps: CrazyGamesBootDeps, fallback: KeyValue): Promise<PortalSession> {
  const loadScript = deps.loadScript ?? loadSdkScript;
  const setTimer = deps.setTimer ?? browserTimer;
  const timeoutMs = deps.timeoutMs ?? sdkLoadTimeoutMs;
  const loaded = await withTimeout(loadScript(sdkUrl), timeoutMs, setTimer);
  if (loaded !== "loaded") return localSession(fallback);

  const readSdk = deps.readSdk ?? readGlobalCrazyGames;
  const sdk = parseSdk(readSdk());
  if (sdk === undefined) return localSession(fallback);
  if (!(await runInit(sdk))) return localSession(fallback);

  const data = readDataModule(sdk);
  const stores = data === undefined ? localPair(fallback) : dataModuleSaveStores({ data, fallback });
  const game = readGameplay(sdk);
  const page = deps.page ?? browserPage();
  const markPlayable = game === undefined || page === undefined ? () => {} : armGameplay(game, page);
  return { store: stores.store, backup: stores.backup, markPlayable };
}

function armGameplay(game: Gameplay, page: VisibilityPage): () => void {
  let armed = false;
  return () => {
    if (armed) return;
    armed = true;
    let playing = false;
    const sync = () => {
      const shouldPlay = page.visibilityState === "visible";
      if (shouldPlay === playing) return;
      try {
        if (shouldPlay) game.gameplayStart();
        else game.gameplayStop();
        playing = shouldPlay;
      } catch {
        return;
      }
    };
    sync();
    page.addEventListener("visibilitychange", sync);
  };
}

async function runInit(sdk: Record<string, unknown>): Promise<boolean> {
  const init = sdk.init;
  if (typeof init !== "function") return true;
  try {
    const result: unknown = Reflect.apply(init, sdk, []);
    if (isThenable(result)) await result;
    return true;
  } catch {
    return false;
  }
}

function parseSdk(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined;
  const sdk = value.SDK;
  if (!isRecord(sdk)) return undefined;
  return sdk;
}

function readDataModule(sdk: Record<string, unknown>): KeyValue | undefined {
  const data = sdk.data;
  if (!isRecord(data)) return undefined;
  const getItem = data.getItem;
  const setItem = data.setItem;
  if (typeof getItem !== "function" || typeof setItem !== "function") return undefined;
  return {
    getItem(key) {
      const result: unknown = Reflect.apply(getItem, data, [key]);
      if (isThenable(result)) throw new Error("async data.getItem");
      if (result === undefined || result === null) return null;
      if (typeof result === "string") return result;
      throw new Error("non-string data.getItem");
    },
    setItem(key, value) {
      const result: unknown = Reflect.apply(setItem, data, [key, value]);
      if (isThenable(result)) throw new Error("async data.setItem");
    },
  };
}

function readGameplay(sdk: Record<string, unknown>): Gameplay | undefined {
  const game = sdk.game;
  if (!isRecord(game)) return undefined;
  const gameplayStart = game.gameplayStart;
  const gameplayStop = game.gameplayStop;
  if (typeof gameplayStart !== "function" || typeof gameplayStop !== "function") return undefined;
  return {
    gameplayStart() {
      Reflect.apply(gameplayStart, game, []);
    },
    gameplayStop() {
      Reflect.apply(gameplayStop, game, []);
    },
  };
}

function localPair(storage: KeyValue): { store: SaveStore; backup: SaveStore } {
  return {
    store: localStorageSaveStore(storage, SAVE_KEY),
    backup: localStorageSaveStore(storage, BACKUP_KEY),
  };
}

function localSession(storage: KeyValue): PortalSession {
  const pair = localPair(storage);
  return { store: pair.store, backup: pair.backup, markPlayable: () => {} };
}

function withTimeout(task: Promise<SdkLoadResult>, timeoutMs: number, setTimer: Timer): Promise<SdkLoadResult> {
  return new Promise((resolve) => {
    let settled = false;
    let cancel = (): void => {};
    const finish = (result: SdkLoadResult) => {
      if (settled) return;
      settled = true;
      cancel();
      resolve(result);
    };
    cancel = setTimer(timeoutMs, () => {
      finish("timeout");
    });
    task.then(
      (result) => {
        finish(result);
      },
      () => {
        finish("failed");
      },
    );
  });
}

function loadSdkScript(url: string): Promise<SdkLoadResult> {
  if (typeof document === "undefined") return Promise.resolve("failed");
  const doc = document;
  return new Promise((resolve) => {
    const script = doc.createElement("script");
    let settled = false;
    const finish = (result: SdkLoadResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    script.src = url;
    script.async = true;
    script.onload = () => {
      finish("loaded");
    };
    script.onerror = () => {
      finish("failed");
    };
    doc.head.appendChild(script);
  });
}

function browserTimer(ms: number, fn: () => void): () => void {
  const id = setTimeout(fn, ms);
  return () => {
    clearTimeout(id);
  };
}

function readGlobalCrazyGames(): unknown {
  const scope: unknown = globalThis;
  if (!isRecord(scope)) return undefined;
  return scope.CrazyGames;
}

function browserPage(): VisibilityPage | undefined {
  if (typeof document === "undefined") return undefined;
  const page = document;
  return {
    get visibilityState() {
      return page.visibilityState === "hidden" ? "hidden" : "visible";
    },
    addEventListener(type, listener) {
      page.addEventListener(type, listener);
    },
    removeEventListener(type, listener) {
      page.removeEventListener(type, listener);
    },
  };
}

function browserKeyValue(): KeyValue | undefined {
  try {
    if (typeof localStorage === "undefined") return undefined;
    return localStorage;
  } catch {
    return undefined;
  }
}

function memoryKeyValue(): KeyValue {
  const values = new Map<string, string>();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return isRecord(value) && typeof value.then === "function";
}
