import { useCallback, useEffect, useRef, useState } from "react";
import {
  BACKUP_KEY,
  SAVE_KEY,
  loadGame,
  localStorageSaveStore,
  readAnalyticsOptOut,
  secondsSinceSessionStart,
  setAnalyticsOptOut,
  startAnalytics,
  track as trackEvent,
  useAutosave,
} from "../platform/index.ts";
import type { SaveStore } from "../platform/index.ts";
import { TrailMapScene } from "../scene/index.ts";
import { activeChore, isRushActive, unlockedGoods } from "../sim/index.ts";
import type { GameState } from "../sim/index.ts";
import { AnalyticsSettings } from "./AnalyticsSettings.tsx";
import { Chores } from "./Chores.tsx";
import { EggHunt } from "./EggHunt.tsx";
import { StandRush } from "./StandRush.tsx";
import { Hud } from "./Hud.tsx";
import { leafRushEvent } from "./rushWatch.ts";
import { Shop } from "./Shop.tsx";
import { useReturnWatch } from "./returnWatch.ts";
import { useHomestead } from "./useHomestead.ts";
import { WelcomeBack } from "./WelcomeBack.tsx";
import { bootSession, publishOfflineReturn } from "./welcome.ts";
import type { WelcomeReceipt } from "./welcome.ts";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

type VisibilityDocument = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

type TrackFn = (event: string, props?: Record<string, string | number | boolean>) => void;

type AppProps = {
  readonly storage?: StorageLike;
  readonly portalStores?: { readonly store: SaveStore; readonly backup: SaveStore };
  readonly now?: () => number;
  readonly track?: TrackFn;
  readonly document?: VisibilityDocument;
};

type BootedSession = {
  readonly store: SaveStore;
  readonly state: GameState;
  readonly receipt: WelcomeReceipt | null;
  readonly now: () => number;
  readonly track: TrackFn;
  readonly document: VisibilityDocument | undefined;
};

function readLocalHour(): number {
  return new Date().getHours();
}

function readCaptureHour(): number {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    if (new URLSearchParams(window.location.search).has("capture")) return 14;
  }
  return readLocalHour();
}

function pageVisible(page: VisibilityDocument | undefined): boolean {
  const target = page ?? (typeof document === "undefined" ? undefined : document);
  if (target === undefined) return false;
  return target.visibilityState !== "hidden";
}

function browserStorage(): StorageLike | undefined {
  try {
    if (typeof localStorage === "undefined") {
      return undefined;
    }
    return localStorage;
  } catch {
    return undefined;
  }
}

function memoryStorage(): StorageLike {
  const values = new Map<string, string>();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

function boot(props: AppProps): BootedSession {
  const storage = props.storage ?? browserStorage() ?? memoryStorage();
  const now = props.now ?? Date.now;
  const at = now();
  const portalStores = props.storage === undefined ? props.portalStores : undefined;
  const store = portalStores?.store ?? localStorageSaveStore(storage, SAVE_KEY);
  const backup = portalStores?.backup ?? localStorageSaveStore(storage, BACKUP_KEY);
  const loaded = loadGame({ store, backup, now: at });
  const session = bootSession(loaded, at);
  const track = props.track ?? trackEvent;
  return {
    store,
    state: session.state,
    receipt: session.receipt,
    now,
    track,
    document: props.document,
  };
}

export function App(props: AppProps) {
  const [booted] = useState(() => boot(props));
  const game = useHomestead(booted.state, {
    track: booted.track,
    secondsSinceStart: () => secondsSinceSessionStart(booted.now()),
  });
  const [receipt, setReceipt] = useState<WelcomeReceipt | null>(booted.receipt);
  const [localHour] = useState(readCaptureHour);
  const [analyticsOff, setAnalyticsOff] = useState(readAnalyticsOptOut);
  const rush = isRushActive(game.state);
  const rushWas = useRef(rush);

  useAutosave(booted.store, game.snapshot);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (new URLSearchParams(window.location.search).get("reel") !== "1") return;
    let stop = () => {};
    let cancel = false;
    void import("./reel.ts").then((reel) => {
      if (!cancel) stop = reel.playReel(game.replaceState);
    });
    return () => {
      cancel = true;
      stop();
    };
  }, [game.replaceState]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (!new URLSearchParams(window.location.search).has("capture")) return;
    document.documentElement.dataset.brhCapture = "1";
    let stop = () => {};
    let cancel = false;
    void import("./storeCapture.ts").then((capture) => {
      if (!cancel) stop = capture.installStoreCapture(game.replaceState);
    });
    return () => {
      cancel = true;
      delete document.documentElement.dataset.brhCapture;
      stop();
    };
  }, [game.replaceState]);

  useEffect(() => startAnalytics({ document: booted.document }), [booted.document]);

  useEffect(() => {
    const event = leafRushEvent(rushWas.current, rush, pageVisible(booted.document));
    rushWas.current = rush;
    if (event !== undefined) booted.track(event);
  }, [rush, booted]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        publishOfflineReturn(booted.receipt, booted.track);
      }
    });
    return () => {
      active = false;
    };
  }, [booted.receipt, booted.track]);

  const onReceipt = useCallback(
    (next: WelcomeReceipt | null) => {
      if (next === null) {
        return;
      }
      setReceipt(next);
      publishOfflineReturn(next, booted.track);
    },
    [booted.track],
  );

  useReturnWatch({
    getState: game.getState,
    replaceState: game.replaceState,
    onReceipt,
    now: booted.now,
    document: booted.document,
  });

  const attention = activeChore(game.state.chores.offer);
  return (
    <TrailMapScene
      model={game.scene}
      rush={rush}
      ripe={attention === "harvest"}
      hungry={attention === "feed"}
      localHour={localHour}
      onBedSelect={attention === "harvest" ? undefined : game.selectBed}
      overlay={
        <>
          <Chores offer={game.state.chores.offer} onPick={game.pick} onFeed={game.feed} onGather={game.gather} />
          <EggHunt
            offer={game.state.miniGames.offer}
            notice={game.notice}
            onOpen={game.openOffer}
            onTap={game.tapEgg}
            onDismiss={game.dismissNotice}
          />
          <StandRush
            offer={game.state.miniGames.offer}
            goods={unlockedGoods(game.state)}
            notice={game.notice}
            onOpen={game.openOffer}
            onServe={game.serve}
            onDismiss={game.dismissNotice}
          />
        </>
      }
      hud={
        <>
          <Hud state={game.state} shopOpen={game.shopOpen} onToggleShop={game.toggleShop} />
          <AnalyticsSettings
            optedOut={analyticsOff}
            onOptOut={(optedOut) => {
              setAnalyticsOptOut(optedOut);
              setAnalyticsOff(optedOut);
            }}
          />
          {game.shopOpen ? <Shop state={game.state} onBuy={game.buy} onClose={game.closeShop} /> : null}
          <WelcomeBack
            receipt={receipt}
            onCollect={() => {
              setReceipt(null);
            }}
          />
        </>
      }
    />
  );
}
