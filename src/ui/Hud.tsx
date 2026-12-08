import { incomeCentsPerMinute } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { formatMoney, pantryLabel } from "./present.ts";
import "./hud.css";

export function Hud({
  state,
  shopOpen,
  onToggleShop,
}: {
  readonly state: GameState;
  readonly shopOpen: boolean;
  readonly onToggleShop: () => void;
}) {
  return (
    <div className="hud">
      <span className="hud__stamp" data-hud="money">{formatMoney(state.moneyCents)}</span>
      <span className="hud__stamp" data-hud="pantry">{pantryLabel(state)}</span>
      <span className="hud__stamp" data-hud="eggs">{`Eggs ${state.eggs}`}</span>
      <span className="hud__stamp" data-hud="rate">{`${formatMoney(incomeCentsPerMinute(state))}/min`}</span>
      <button type="button" className="hud__stamp" data-hud="upgrades" aria-expanded={shopOpen} onClick={onToggleShop}>
        Upgrades
      </button>
    </div>
  );
}
