import { BED_SLOTS, DRIVING_CAR_SLOTS, HEN_SLOTS, PARKED_CAR_SLOTS } from "./geometry.ts";

export const CROP_KINDS = ["beans", "corn", "squash"] as const;
export type CropKind = (typeof CROP_KINDS)[number];

export type GardenBed = {
  readonly crop: CropKind;
  readonly progressMs?: number;
  readonly growMs?: number;
};

export type TrailPantry = {
  readonly beans: number;
  readonly corn: number;
  readonly squash: number;
};

export type TrailMapSceneModel = {
  readonly beds: readonly GardenBed[];
  readonly hasSawmill: boolean;
  readonly henCount: number;
  readonly carsOnRoad: number;
  readonly carsAtStand: number;
  readonly cash: number;
  readonly pantry?: TrailPantry;
  readonly eggs?: number;
};

export type TrailMapPresentation = {
  readonly beds: readonly GardenBed[];
  readonly showSawmill: boolean;
  readonly henCount: number;
  readonly carsOnRoad: number;
  readonly carsAtStand: number;
  readonly cashLabel: string;
  readonly pantry: TrailPantry;
  readonly eggs: number;
};

const emptyPantry: TrailPantry = { beans: 0, corn: 0, squash: 0 };

function clampCount(value: number, max: number): number {
  return Math.min(max, Math.max(0, Math.trunc(value)));
}

export function presentTrailMap(model: TrailMapSceneModel): TrailMapPresentation {
  return {
    beds: model.beds.slice(0, BED_SLOTS.length).map((bed) => ({
      crop: bed.crop,
      progressMs: bed.progressMs ?? 0,
      growMs: bed.growMs ?? 0,
    })),
    showSawmill: model.hasSawmill,
    henCount: clampCount(model.henCount, HEN_SLOTS.length),
    carsOnRoad: clampCount(model.carsOnRoad, DRIVING_CAR_SLOTS.length),
    carsAtStand: clampCount(model.carsAtStand, PARKED_CAR_SLOTS.length),
    cashLabel: `$${Math.max(0, Math.trunc(model.cash))}`,
    pantry: model.pantry ?? emptyPantry,
    eggs: model.eggs ?? 0,
  };
}
