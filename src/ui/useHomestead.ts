import { useCallback, useEffect, useRef, useState } from "react";
import { advance, initialState } from "../sim/index.ts";
import type { GameState, UpgradeId } from "../sim/index.ts";
import { purchase, sceneModelFromState, selectBed as plantNextCrop } from "./present.ts";
import { createSnapshot } from "./snapshot.ts";
import type { GameSnapshot } from "./snapshot.ts";
import { useGameLoop } from "./useGameLoop.ts";

export type { GameSnapshot };

export function useHomestead(starting?: GameState): {
  readonly state: GameState;
  readonly scene: ReturnType<typeof sceneModelFromState>;
  readonly shopOpen: boolean;
  readonly snapshot: () => GameSnapshot;
  readonly getState: () => GameState;
  readonly replaceState: (state: GameState) => void;
  readonly toggleShop: () => void;
  readonly closeShop: () => void;
  readonly selectBed: (index: number) => void;
  readonly buy: (id: UpgradeId) => void;
} {
  const [state, setState] = useState(() => starting ?? initialState());
  const [shopOpen, setShopOpen] = useState(false);
  const stateRef = useRef(state);
  const snapshot = useCallback(() => createSnapshot(stateRef)(), []);
  const getState = useCallback(() => stateRef.current, []);
  const replaceState = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    stateRef.current = state;
  });

  useGameLoop((seconds) => {
    setState((current) => advance(current, seconds));
  });

  return {
    state,
    scene: sceneModelFromState(state),
    shopOpen,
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
      setState((current) => purchase(current, id));
    },
  };
}
