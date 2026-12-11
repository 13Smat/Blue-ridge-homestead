import { useCallback, useEffect, useRef, useState } from "react";
import {
  advance,
  feedHens,
  gatherEgg,
  initialState,
  openMiniGame,
  pickPlant,
  serveCustomer,
  tapEgg as collectEgg,
  tickPlay,
} from "../sim/index.ts";
import type { ChoreEvent, GameState, MiniGameEvent, StandGood, UpgradeId } from "../sim/index.ts";
import { sceneModelFromState, selectBed as plantNextCrop } from "./present.ts";
import { settlePurchase } from "./purchases.ts";
import { createSnapshot } from "./snapshot.ts";
import type { GameSnapshot } from "./snapshot.ts";
import { useGameLoop } from "./useGameLoop.ts";

export type { GameSnapshot };

export type MiniGameNotice =
  | { readonly game: "egg_hunt"; readonly eggs: number; readonly golden: number; readonly reward: number }
  | { readonly game: "stand_rush"; readonly served: number; readonly streak: number; readonly reward: number };

type HomesteadOptions = {
  readonly track?: (event: string, props?: Record<string, string | number | boolean>) => void;
  readonly secondsSinceStart?: () => number;
  readonly onMiniGameEnd?: (event: MiniGameNotice) => void;
};

export function useHomestead(starting?: GameState, options?: HomesteadOptions): {
  readonly state: GameState;
  readonly scene: ReturnType<typeof sceneModelFromState>;
  readonly shopOpen: boolean;
  readonly notice: MiniGameNotice | null;
  readonly snapshot: () => GameSnapshot;
  readonly getState: () => GameState;
  readonly replaceState: (state: GameState) => void;
  readonly toggleShop: () => void;
  readonly closeShop: () => void;
  readonly selectBed: (index: number) => void;
  readonly buy: (id: UpgradeId) => void;
  readonly openOffer: () => void;
  readonly tapEgg: (spotId: number) => void;
  readonly serve: (good: StandGood) => void;
  readonly dismissNotice: () => void;
  readonly pick: (plantId: number) => void;
  readonly feed: () => void;
  readonly gather: (eggId: number) => void;
} {
  const [state, setState] = useState(() => starting ?? initialState());
  const [shopOpen, setShopOpen] = useState(false);
  const [notice, setNotice] = useState<MiniGameNotice | null>(null);
  const stateRef = useRef(state);
  const optionsRef = useRef(options);
  const pending = useRef<MiniGameEvent[]>([]);
  const chorePending = useRef<ChoreEvent[]>([]);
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
    const choreEvents = chorePending.current.splice(0);
    const trackEvent = optionsRef.current?.track;
    const onMiniGameEnd = optionsRef.current?.onMiniGameEnd;
    for (const event of choreEvents) {
      const key = `chore:${event.kind}:${event.id}`;
      if (reported.current.has(key)) {
        continue;
      }
      reported.current.add(key);
      trackEvent?.(choreEventName(event.kind), { chore: event.chore, reward: event.reward });
    }
    for (const event of events) {
      const key = `${event.kind}:${event.id}`;
      if (reported.current.has(key)) {
        continue;
      }
      reported.current.add(key);
      if (event.kind === "started") {
        trackEvent?.("brh_minigame_start", { game: event.game });
        continue;
      }
      if (event.game === "egg_hunt") {
        const eggNotice = { game: "egg_hunt" as const, eggs: event.eggs, golden: event.golden, reward: event.reward };
        trackEvent?.("brh_minigame_end", eggNotice);
        onMiniGameEnd?.(eggNotice);
        setNotice(eggNotice);
        continue;
      }
      const rushNotice = {
        game: "stand_rush" as const,
        served: event.served,
        streak: event.streak,
        reward: event.reward,
      };
      trackEvent?.("brh_minigame_end", rushNotice);
      onMiniGameEnd?.(rushNotice);
      setNotice(rushNotice);
    }
  }, [state]);

  useGameLoop((seconds) => {
    const elapsedMs = Math.round(seconds * 1000);
    setState((current) => {
      const played = tickPlay(advance(current, seconds), elapsedMs);
      if (played.mini !== null) {
        pending.current.push(played.mini);
      }
      if (played.chore !== null) {
        chorePending.current.push(played.chore);
      }
      return played.state;
    });
  });

  return {
    state,
    scene: sceneModelFromState(state),
    shopOpen,
    notice,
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
    openOffer() {
      setState((current) => {
        const opened = openMiniGame(current);
        if (opened.event !== null) {
          pending.current.push(opened.event);
        }
        return opened.state;
      });
    },
    tapEgg(spotId: number) {
      setState((current) => collectEgg(current, spotId));
    },
    serve(good: StandGood) {
      setState((current) => serveCustomer(current, good));
    },
    dismissNotice() {
      setNotice(null);
    },
    pick(plantId: number) {
      setState((current) => {
        const picked = pickPlant(current, plantId);
        for (const event of picked.events) {
          chorePending.current.push(event);
        }
        return picked.state;
      });
    },
    feed() {
      setState((current) => {
        const fed = feedHens(current);
        for (const event of fed.events) {
          chorePending.current.push(event);
        }
        return fed.state;
      });
    },
    gather(eggId: number) {
      setState((current) => {
        const gathered = gatherEgg(current, eggId);
        for (const event of gathered.events) {
          chorePending.current.push(event);
        }
        return gathered.state;
      });
    },
  };
}

function choreEventName(kind: ChoreEvent["kind"]): string {
  if (kind === "offered") {
    return "chore_offered";
  }
  if (kind === "started") {
    return "chore_started";
  }
  if (kind === "completed") {
    return "chore_completed";
  }
  return "chore_expired";
}
