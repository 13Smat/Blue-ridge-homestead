import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { runPortalBoot } from "./platform/portal.ts";
import type { SaveStore } from "./platform/saveStore.ts";
import { App } from "./ui/App.tsx";
import "./index.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("Missing #root");
}

void start(rootElement);

async function start(root: HTMLElement): Promise<void> {
  let portalStores: { readonly store: SaveStore; readonly backup: SaveStore } | undefined;
  let markPlayable: () => void = () => {};
  const reelStorage = await devReelStorage();
  await runPortalBoot({
    portal: import.meta.env.VITE_PORTAL,
    async bootCrazyGames() {
      if (import.meta.env.VITE_PORTAL !== "crazygames") return;
      const { bootCrazyGamesPortal } = await import("./platform/crazyGames.ts");
      const session = await bootCrazyGamesPortal();
      portalStores = session;
      markPlayable = session.markPlayable;
    },
  });
  createRoot(root).render(
    <StrictMode>
      <App portalStores={portalStores} storage={reelStorage} />
    </StrictMode>,
  );
  markPlayable();
}

async function devReelStorage(): Promise<Pick<Storage, "getItem" | "setItem"> | undefined> {
  if (!import.meta.env.DEV) return undefined;
  if (new URLSearchParams(window.location.search).get("reel") !== "1") return undefined;
  const { memoryStorage } = await import("./ui/reel.ts");
  return memoryStorage();
}
