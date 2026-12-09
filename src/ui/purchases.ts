import { buy, costCents } from "../sim/index.ts";
import type { GameState, UpgradeId } from "../sim/index.ts";

export type PurchaseEvent = {
  readonly event: "brh_upgrade_purchased" | "brh_first_purchase" | "brh_unlock";
  readonly props: Record<string, string | number | boolean>;
};

const unlockNames = {
  corn: "corn",
  sawmill: "sawmill",
  runner: "crate runner",
  squash: "squash",
} as const;

export function settlePurchase(
  before: GameState,
  id: UpgradeId,
  secondsSinceStart: number,
): { readonly state: GameState; readonly events: readonly PurchaseEvent[] } {
  const result = buy(before, id);
  if (!result.ok) return { state: before, events: [] };
  const events: PurchaseEvent[] = [
    {
      event: "brh_upgrade_purchased",
      props: {
        upgrade_id: id,
        level: result.state.upgrades[id],
        cost: costCents(id, before.upgrades[id]),
      },
    },
  ];
  if (Object.values(before.upgrades).every((level) => level === 0)) {
    events.push({ event: "brh_first_purchase", props: { seconds_since_start: secondsSinceStart } });
  }
  const what = unlockName(id);
  if (what !== undefined && before.upgrades[id] === 0) {
    events.push({ event: "brh_unlock", props: { what, seconds_since_start: secondsSinceStart } });
  }
  return { state: result.state, events };
}

function unlockName(id: UpgradeId): (typeof unlockNames)[keyof typeof unlockNames] | undefined {
  switch (id) {
    case "corn":
    case "sawmill":
    case "runner":
    case "squash":
      return unlockNames[id];
    default:
      return undefined;
  }
}
