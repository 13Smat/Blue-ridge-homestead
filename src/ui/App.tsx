import { TrailMapScene, type TrailMapSceneModel } from "../scene/index.ts";

const demoScene = {
  beds: [{ crop: "beans" }, { crop: "corn" }, { crop: "squash" }],
  hasSawmill: true,
  henCount: 3,
  carsOnRoad: 2,
  carsAtStand: 1,
  cash: 42,
} satisfies TrailMapSceneModel;

function readDemoQuery(): { readonly rush: boolean; readonly localHour?: number } {
  if (typeof window === "undefined") {
    return { rush: false };
  }
  const params = new URLSearchParams(window.location.search);
  const rush = params.get("rush") === "1";
  const rawHour = params.get("hour");
  if (rawHour === null) {
    return { rush };
  }
  const localHour = Number(rawHour);
  if (!Number.isFinite(localHour)) {
    return { rush };
  }
  return { rush, localHour };
}

export function App() {
  const demo = readDemoQuery();
  return <TrailMapScene model={demoScene} rush={demo.rush} localHour={demo.localHour} />;
}
