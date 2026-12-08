import type { crops } from "./content.ts";

export type CropId = keyof typeof crops;
export type Pantry = Record<CropId, number>;
export type Bed = { crop: CropId; progressMs: number };
export type GameState = {
  moneyCents: number;
  pantry: Pantry;
  eggs: number;
  eggProgressMs: number;
  beds: readonly Bed[];
  hens: number;
  customerProgressMs: number;
  stepRemainderMs: number;
};
