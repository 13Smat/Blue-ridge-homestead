export const ink = Object.freeze({
  ink: "#2b2118",
  paper: "#f4ead4",
  soil: "#6b4a2e",
  board: "#a8713f",
  leaf: "#3f6b32",
  leafDark: "#23421c",
  bean: "#2f6b3a",
  corn: "#e2b437",
  husk: "#7d9a45",
  squash: "#e07a2f",
  straw: "#d7b15a",
  hen: "#fbf6ea",
  comb: "#c23b2c",
  beak: "#e0952c",
  egg: "#fffdf8",
  gold: "#f0c84a",
  awning: "#c0503a",
  wood: "#7a5532",
  ridge: "#8aa08a",
  ridgeFar: "#c5d0dc",
  flower: "#c45b78",
});

export const cropNames = Object.freeze({
  beans: "Beans",
  corn: "Corn",
  squash: "Squash",
});

export type CropStage = "sprout" | "leaf" | "fruit" | "ripe";

export function cropStage(progressMs: number, growMs: number, ripe: boolean): CropStage {
  if (ripe) {
    return "ripe";
  }
  const grown = growMs > 0 ? progressMs / growMs : 0;
  if (grown >= 0.67) {
    return "fruit";
  }
  if (grown >= 0.34) {
    return "leaf";
  }
  return "sprout";
}
