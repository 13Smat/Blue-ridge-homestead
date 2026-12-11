import { persistedChores, readChores } from "./chores.ts";
import { cropIds, start } from "./content.ts";
import { readMiniGames } from "./miniGames.ts";
import { initialState } from "./state.ts";
import type { Bed, CropId, GameState, Pantry } from "./types.ts";

export const SAVE_VERSION = 4 as const;

export type PersistedGameState = GameState & Record<string, unknown>;

export type SaveV4 = {
  version: typeof SAVE_VERSION;
  lastSeenAt: number;
  state: PersistedGameState;
};

export type ParsedSave =
  | { kind: "ok"; save: SaveV4 }
  | { kind: "corrupt"; raw: string }
  | { kind: "newer"; raw: string };

const migrations = [fillUpgradeLevels];

export function serializeSave(input: { state: GameState; lastSeenAt: number }): string {
  return JSON.stringify({
    version: SAVE_VERSION,
    lastSeenAt: input.lastSeenAt,
    state: { ...input.state, chores: persistedChores(input.state.chores) },
  });
}

export function parseSave(raw: string): ParsedSave {
  const payload = readPayload(raw);
  if (payload === undefined) {
    return { kind: "corrupt", raw };
  }
  const version = payload.version;
  if (typeof version === "number" && version > SAVE_VERSION) {
    return { kind: "newer", raw };
  }
  if (version !== 1 && version !== 2 && version !== 3 && version !== SAVE_VERSION) {
    return { kind: "corrupt", raw };
  }
  if (!isFiniteNumber(payload.lastSeenAt) || !isPlainObject(payload.state)) {
    return { kind: "corrupt", raw };
  }
  return {
    kind: "ok",
    save: {
      version: SAVE_VERSION,
      lastSeenAt: payload.lastSeenAt,
      state: finish(payload.state),
    },
  };
}

export function freshState(now: number): { state: PersistedGameState; lastSeenAt: number } {
  return { state: finish(copyState(initialState())), lastSeenAt: now };
}

function finish(state: Record<string, unknown>): PersistedGameState {
  let current = state;
  for (const migrate of migrations) {
    current = migrate(current);
  }
  return reconcile(current);
}

function fillUpgradeLevels(state: Record<string, unknown>): Record<string, unknown> {
  return {
    ...state,
    upgrades: upgradeLevels(state.upgrades, initialState().upgrades),
  };
}

function copyState(state: GameState): Record<string, unknown> {
  return {
    ...state,
    pantry: { ...state.pantry },
    upgrades: { ...state.upgrades },
    beds: state.beds.map((bed) => ({ crop: bed.crop, progressMs: bed.progressMs })),
  };
}

function reconcile(saved: Record<string, unknown>): PersistedGameState {
  const base = initialState();
  const next: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(base)) {
    if (key === "beds") {
      next.beds = reconcileBeds(saved.beds, base.beds);
    } else if (key === "pantry") {
      next.pantry = reconcilePantry(saved.pantry, base.pantry);
    } else if (key === "upgrades") {
      next.upgrades = upgradeLevels(saved.upgrades, base.upgrades);
    } else if (key === "miniGames") {
      next.miniGames = readMiniGames(saved.miniGames, saved.eggHunt);
    } else if (key === "chores") {
      next.chores = readChores(saved.chores);
    } else if (typeof fallback === "number") {
      const value = saved[key];
      next[key] = isFiniteNumber(value) ? value : fallback;
    } else {
      next[key] = fallback;
    }
  }
  for (const [key, value] of Object.entries(saved)) {
    if (key === "eggHunt" || key in next) {
      continue;
    }
    next[key] = value;
  }
  return next as PersistedGameState;
}

function upgradeLevels(
  value: unknown,
  fallback: GameState["upgrades"],
): GameState["upgrades"] {
  const source = isPlainObject(value) ? value : {};
  const levels = { ...fallback };
  for (const id of Object.keys(fallback) as (keyof GameState["upgrades"])[]) {
    const level = source[id];
    if (isFiniteNumber(level)) {
      levels[id] = level;
    }
  }
  return levels;
}

function reconcilePantry(value: unknown, fallback: Pantry): Pantry {
  const source = isPlainObject(value) ? value : {};
  const pantry = { ...fallback };
  for (const id of cropIds) {
    const amount = source[id];
    if (isFiniteNumber(amount)) {
      pantry[id] = amount;
    }
  }
  return pantry;
}

function reconcileBeds(value: unknown, fallback: readonly Bed[]): Bed[] {
  if (!Array.isArray(value)) {
    return fallback.map((bed) => ({ crop: bed.crop, progressMs: bed.progressMs }));
  }
  const shape = fallback[0] ?? { crop: start.crop, progressMs: 0 };
  return value.map((entry, index) => reconcileBed(entry, fallback[index] ?? shape));
}

function reconcileBed(value: unknown, fallback: Bed): Bed {
  if (!isPlainObject(value)) {
    return { crop: fallback.crop, progressMs: fallback.progressMs };
  }
  return {
    crop: isCropId(value.crop) ? value.crop : fallback.crop,
    progressMs: isFiniteNumber(value.progressMs) ? value.progressMs : fallback.progressMs,
  };
}

function readPayload(raw: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function isCropId(value: unknown): value is CropId {
  return cropIds.some((id) => id === value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
