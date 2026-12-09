import { useCallback, useEffect, useRef, useState } from "react";
import { advance, initialState, openEggHunt, tapEgg as collectEgg, tickEggHunt } from "../sim/index.ts";
import type { GameState, HuntEvent, UpgradeId } from "../sim/index.ts";
import { sceneModelFromState, selectBed as plantNextCrop } from "./present.ts";
import { settlePurchase } from "./purchases.ts";
import { createSnapshot } from "./snapshot.ts";
import type { GameSnapshot } from "./snapshot.ts";
import { useGameLoop } from "./useGameLoop.ts";

export type { GameSnapshot };

export type HuntNotice = {
  readonly eggs: number;
  readonly golden: number;
  readonly reward: number;
};

type HomesteadOptions = {
  readonly track?: (event: string, props?: Record<string, string | number | boolean>) => void;
  readonly secondsSinceStart?: () => number;
  readonly onHuntEnd?: (event: HuntNotice) => void;
};

export function useHomestead(starting?: GameState, options?: HomesteadOptions): {
  readonly state: GameState;
  readonly scene: ReturnType<typeof sceneModelFromState>;
  readonly shopOpen: boolean;
  readonly huntNotice: HuntNotice | null;
  readonly snapshot: () => GameSnapshot;
  readonly getState: () => GameState;
  readonly replaceState: (state: GameState) => void;
  readonly toggleShop: () => void;
  readonly closeShop: () => void;
  readonly selectBed: (index: number) => void;
  readonly buy: (id: UpgradeId) => void;
  readonly openHunt: () => void;
  readonly tapEgg: (spotId: number) => void;
  readonly dismissHuntNotice: () => void;
} {
  const [state, setState] = useState(() => starting ?? initialState());
  const [shopOpen, setShopOpen] = useState(false);
  const [huntNotice, setHuntNotice] = useState<HuntNotice | null>(null);
  const stateRef = useRef(state);
  const optionsRef = useRef(options);
  const pending = useRef<HuntEvent[]>([]);
  const reported = useRef(new Set<string>());
  const snapshot = useCallback(() => createSnapshot(stateRef)(), []);
  const getState = useCallback(() => stateRef.current, []);
  const replaceState = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    stateRef.current = state;
    optionsRef.current = options;
  });

  useEffect(() => {
    const events = pending.current.splice(0);
    const trackEvent = optionsRef.current?.track;
    const onHuntEnd = optionsRef.current?.onHuntEnd;
    for (const event of events) {
      const key = `${event.kind}:${event.id}`;
      if (reported.current.has(key)) {
        continue;
      }
      reported.current.add(key);
      if (event.kind === "started") {
        trackEvent?.("brh_minigame_start", {});
        continue;
      }
      trackEvent?.("brh_minigame_end", {
        eggs: event.eggs,
        golden: event.golden,
        reward: event.reward,
      });
      onHuntEnd?.(event);
      setHuntNotice(event);
    }
  }, [state]);

  useGameLoop((seconds) => {
    const elapsedMs = Math.round(seconds * 1000);
    setState((current) => {
      const ticked = tickEggHunt(advance(current, seconds), elapsedMs);
      if (ticked.event !== null) {
        pending.current.push(ticked.event);
      }
      return ticked.state;
    });
  });

  return {
    state,
    scene: sceneModelFromState(state),
    shopOpen,
    huntNotice,
    snapshot,
    getState,
    replaceState,
    toggleShop() {
      setShopOpen((open) => !open);
    },
    closeShop() {
      setShopOpen(false);
    },
    selectBed(index: number) {
      setState((current) => plantNextCrop(current, index));
    },
    buy(id: UpgradeId) {
      const current = stateRef.current;
      const seconds = optionsRef.current?.secondsSinceStart?.() ?? 0;
      const settled = settlePurchase(current, id, seconds);
      if (settled.events.length === 0) {
        return;
      }
      stateRef.current = settled.state;
      setState(settled.state);
      const trackEvent = optionsRef.current?.track;
      if (trackEvent === undefined) {
        return;
      }
      for (const purchaseEvent of settled.events) {
        trackEvent(purchaseEvent.event, purchaseEvent.props);
      }
    },
    openHunt() {
      setState((current) => {
        const opened = openEggHunt(current);
        if (opened.event !== null) {
          pending.current.push(opened.event);
        }
        return opened.state;
      });
    },
    tapEgg(spotId: number) {
      setState((current) => collectEgg(current, spotId));
    },
    dismissHuntNotice() {
      setHuntNotice(null);
    },
  };
}
