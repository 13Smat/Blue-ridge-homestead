import { TrailMapScene, type TrailMapSceneModel } from "../scene/index.ts";

const demoScene = {
  beds: [{ crop: "beans" }, { crop: "corn" }, { crop: "squash" }],
  hasSawmill: true,
  henCount: 3,
  carsOnRoad: 2,
  carsAtStand: 1,
  cash: 42,
} satisfies TrailMapSceneModel;

export function App() {
  return <TrailMapScene model={demoScene} />;
}
