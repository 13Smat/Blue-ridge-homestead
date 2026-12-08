import type { LoadedGame } from "../platform/saveStore.ts";
import { computeOffline } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { formatMoney } from "./present.ts";

export type WelcomeReceipt = {
  readonly awaySeconds: number;
  readonly creditedSeconds: number;
  readonly payoutCents: number;
};

export type CreditedReturn = {
  readonly state: GameState;
  readonly receipt: WelcomeReceipt | null;
};

export function creditReturn(state: GameState, lastSeenAt: number, now: number): CreditedReturn {
  const result = computeOffline({ state, lastSeenAt, now });
  if (!result.showPanel) {
    return { state: result.state, receipt: null };
  }
  return {
    state: result.state,
    receipt: {
      awaySeconds: result.awaySeconds,
      creditedSeconds: result.creditedSeconds,
      payoutCents: result.payout,
    },
  };
}

export function bootSession(loaded: LoadedGame, now: number): CreditedReturn {
  if (loaded.fresh) {
    return { state: loaded.state, receipt: null };
  }
  return creditReturn(loaded.state, loaded.lastSeenAt, now);
}

export function formatAway(awaySeconds: number): string {
  const minutes = Math.floor(awaySeconds / 60);
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function welcomeLine(receipt: WelcomeReceipt): string {
  return `While you were away (${formatAway(receipt.awaySeconds)}): +${formatMoney(receipt.payoutCents)}`;
}

export function publishOfflineReturn(
  receipt: WelcomeReceipt | null,
  track: (event: string, props: Record<string, number>) => void,
): void {
  if (receipt === null) {
    return;
  }
  track("brh_offline_return", {
    away_seconds: receipt.awaySeconds,
    credited_seconds: receipt.creditedSeconds,
    payout: receipt.payoutCents,
  });
}
