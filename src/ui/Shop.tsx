import type { GameState, UpgradeId } from "../sim/index.ts";
import { shopRows } from "./present.ts";

export function Shop({
  state,
  onBuy,
  onClose,
}: {
  readonly state: GameState;
  readonly onBuy: (id: UpgradeId) => void;
  readonly onClose: () => void;
}) {
  return (
    <div className="shop" role="dialog" aria-label="Upgrades">
      {shopRows(state).map((offer) => (
        <div key={offer.id} className="shop__row">
          <span>{offer.name}</span>
          <span>{offer.effect}</span>
          <span>{`Lv ${offer.level}/${offer.max}`}</span>
          <span>{offer.costLabel}</span>
          {offer.reason === "locked" ? <span>Needs sawmill</span> : null}
          <button
            type="button"
            className="shop__buy"
            disabled={offer.disabled}
            data-upgrade={offer.id}
            data-reason={offer.reason}
            onClick={() => onBuy(offer.id)}
          >
            Buy
          </button>
        </div>
      ))}
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  );
}
