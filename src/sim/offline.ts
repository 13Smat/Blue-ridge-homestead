import { advance } from "./advance.ts";
import type { GameState } from "./types.ts";
import { offlineCapHours } from "./upgrades.ts";

export const offlineRules = {
  efficiency: 0.1,
  panelAfterSeconds: 120,
} as const;

export type OfflineInput = {
  state: GameState;
  lastSeenAt: number;
  now: number;
};

export type OfflineResult = {
  state: GameState;
  awaySeconds: number;
  creditedSeconds: number;
  payout: number;
  showPanel: boolean;
};

const msPerHour = 3_600_000;
const msPerSecond = 1_000;

export function computeOffline(input: OfflineInput): OfflineResult {
  const awayMs = elapsedMs(input.now, input.lastSeenAt);
  const capMs = offlineCapHours(input.state) * msPerHour;
  const creditedMs = Math.floor(Math.min(awayMs, capMs) / 10);
  const creditedSeconds = creditedMs / msPerSecond;
  const state = advance(input.state, creditedSeconds);
  return {
    state,
    awaySeconds: awayMs / msPerSecond,
    creditedSeconds,
    payout: state.moneyCents - input.state.moneyCents,
    showPanel: awayMs >= offlineRules.panelAfterSeconds * msPerSecond,
  };
}

function elapsedMs(now: number, lastSeenAt: number): number {
  if (!Number.isFinite(now) || !Number.isFinite(lastSeenAt) || now < lastSeenAt) {
    return 0;
  }
  return now - lastSeenAt;
}
