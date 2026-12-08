import { BED_SLOTS, DRIVING_CAR_SLOTS, HEN_SLOTS, PARKED_CAR_SLOTS } from "./geometry.ts";

export const CROP_KINDS = ["beans", "corn", "squash"] as const;
export type CropKind = (typeof CROP_KINDS)[number];

export type GardenBed = {
  readonly crop: CropKind;
};

export type TrailMapSceneModel = {
  readonly beds: readonly GardenBed[];
  readonly hasSawmill: boolean;
  readonly henCount: number;
  readonly carsOnRoad: number;
  readonly carsAtStand: number;
  readonly cash: number;
};

export type TrailMapPresentation = {
  readonly beds: readonly GardenBed[];
  readonly showSawmill: boolean;
  readonly henCount: number;
  readonly carsOnRoad: number;
  readonly carsAtStand: number;
  readonly cashLabel: string;
};

function clampCount(value: number, max: number): number {
  return Math.min(max, Math.max(0, Math.trunc(value)));
}

export function presentTrailMap(model: TrailMapSceneModel): TrailMapPresentation {
  return {
    beds: model.beds.slice(0, BED_SLOTS.length),
    showSawmill: model.hasSawmill,
    henCount: clampCount(model.henCount, HEN_SLOTS.length),
    carsOnRoad: clampCount(model.carsOnRoad, DRIVING_CAR_SLOTS.length),
    carsAtStand: clampCount(model.carsAtStand, PARKED_CAR_SLOTS.length),
    cashLabel: `$${Math.max(0, Math.trunc(model.cash))}`,
  };
}
