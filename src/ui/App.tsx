import { useState } from "react";
import { TrailMapScene } from "../scene/index.ts";
import { isRushActive } from "../sim/index.ts";
import { Hud } from "./Hud.tsx";
import { Shop } from "./Shop.tsx";
import { useHomestead } from "./useHomestead.ts";

function readLocalHour(): number {
  return new Date().getHours();
}

export function App() {
  const game = useHomestead();
  const [localHour] = useState(readLocalHour);
  return (
    <TrailMapScene
      model={game.scene}
      rush={isRushActive(game.state)}
      localHour={localHour}
      onBedSelect={game.selectBed}
      hud={
        <>
          <Hud state={game.state} shopOpen={game.shopOpen} onToggleShop={game.toggleShop} />
          {game.shopOpen ? <Shop state={game.state} onBuy={game.buy} onClose={game.closeShop} /> : null}
        </>
      }
    />
  );
}
