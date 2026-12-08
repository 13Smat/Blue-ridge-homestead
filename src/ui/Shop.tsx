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
      <div className="shop__list">
        {shopRows(state).map((offer) => (
          <div key={offer.id} className="shop__row">
            <div className="shop__main">
              <span className="shop__name">{offer.name}</span>
              <span>{`Lv ${offer.level}/${offer.max}`}</span>
              <span>{offer.costLabel}</span>
              {offer.reason === "locked" ? <span>Needs sawmill</span> : null}
            </div>
            <span className="shop__effect">{offer.effect}</span>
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
      </div>
      <button type="button" className="shop__close" onClick={onClose}>
        Close
      </button>
    </div>
  );
}
