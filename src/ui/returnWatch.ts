import { useEffect } from "react";
import type { GameState } from "../sim/index.ts";
import { creditReturn } from "./welcome.ts";
import type { WelcomeReceipt } from "./welcome.ts";

type VisibilityDocument = Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;

export function startReturnWatch(input: {
  getState: () => GameState;
  replaceState: (state: GameState) => void;
  onReceipt: (receipt: WelcomeReceipt | null) => void;
  now: () => number;
  document?: VisibilityDocument;
}): () => void {
  const target = input.document ?? liveDocument();
  if (target === undefined) {
    return () => {};
  }
  let hiddenAt: number | undefined;
  const onVisibility = () => {
    if (target.visibilityState === "hidden") {
      hiddenAt = input.now();
      return;
    }
    if (target.visibilityState !== "visible" || hiddenAt === undefined) {
      return;
    }
    const credited = creditReturn(input.getState(), hiddenAt, input.now());
    input.replaceState(credited.state);
    input.onReceipt(credited.receipt);
    hiddenAt = undefined;
  };
  target.addEventListener("visibilitychange", onVisibility);
  return () => {
    target.removeEventListener("visibilitychange", onVisibility);
  };
}

export function useReturnWatch(input: {
  getState: () => GameState;
  replaceState: (state: GameState) => void;
  onReceipt: (receipt: WelcomeReceipt | null) => void;
  now: () => number;
  document?: VisibilityDocument;
}): void {
  const { getState, replaceState, onReceipt, now, document: target } = input;
  useEffect(
    () => startReturnWatch({ getState, replaceState, onReceipt, now, document: target }),
    [getState, replaceState, onReceipt, now, target],
  );
}

function liveDocument(): VisibilityDocument | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  return document;
}
