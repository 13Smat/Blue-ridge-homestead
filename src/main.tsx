import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { PortalSession } from "./platform/crazyGames.ts";
import { runPortalBoot } from "./platform/portal.ts";
import { App } from "./ui/App.tsx";
import "./index.css";

export async function start(
  root: HTMLElement,
  boot: () => Promise<PortalSession | undefined> = defaultPortalBoot,
): Promise<void> {
  const session = await boot();
  const reelStorage = await devReelStorage();
  const markPlayable = session === undefined ? () => {} : session.markPlayable;
  try {
    flushSync(() => {
      createRoot(root).render(
        <StrictMode>
          <App
            portalStores={
              session === undefined ? undefined : { store: session.store, backup: session.backup }
            }
            storage={reelStorage}
          />
        </StrictMode>,
      );
    });
    markPlayable();
  } finally {
    document.getElementById("boot-loader")?.remove();
  }
}

async function defaultPortalBoot(): Promise<PortalSession | undefined> {
  let session: PortalSession | undefined;
  await runPortalBoot({
    portal: import.meta.env.VITE_PORTAL,
    async bootCrazyGames() {
      if (import.meta.env.VITE_PORTAL !== "crazygames") return;
      const { bootCrazyGamesPortal } = await import("./platform/crazyGames.ts");
      session = await bootCrazyGamesPortal();
    },
  });
  return session;
}

async function devReelStorage(): Promise<Pick<Storage, "getItem" | "setItem"> | undefined> {
  if (!import.meta.env.DEV) return undefined;
  const params = new URLSearchParams(window.location.search);
  if (params.get("reel") !== "1" && !params.has("capture")) return undefined;
  const { memoryStorage } = await import("./ui/reel.ts");
  return memoryStorage();
}

if (import.meta.env.MODE !== "test") {
  const rootElement = document.getElementById("root");
  if (rootElement === null) {
    throw new Error("Missing #root");
  }
  void start(rootElement);
}
