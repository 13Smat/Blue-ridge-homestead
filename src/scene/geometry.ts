export type Point = {
  readonly x: number;
  readonly y: number;
};

export type Box = Point & {
  readonly width: number;
  readonly height: number;
};

export type ParkedCarSlot = Point & {
  readonly angle: number;
  readonly paint: string;
};

export type DrivingCarSlot = {
  readonly restDistance: string;
  readonly delaySeconds: number;
  readonly paint: string;
};

export const BOARD = { width: 1600, height: 900 } as const;

export const PAPER: Box = { x: 120, y: 70, width: 1340, height: 760 };

export const ROAD_D =
  "M 130 592 C 150 588, 184 574, 220 560 C 400 490, 480 650, 660 560 C 860 460, 940 620, 1140 530 C 1280 460, 1360 490, 1460 500";

export const DRIVE_SECONDS = 28;

export const TITLE_STAMP: Point = { x: 156, y: 94 };

export const CASH_STAMP: Box = { x: 1270, y: 96, width: 154, height: 72 };

export const ROAD_LABEL = { x: 930, y: 628, angle: -3 } as const;

export const LEGEND: Box = { x: 150, y: 640, width: 236, height: 166 };

export const BED_SLOTS: readonly Box[] = [
  { x: 160, y: 236, width: 150, height: 112 },
  { x: 320, y: 236, width: 150, height: 112 },
  { x: 480, y: 236, width: 150, height: 112 },
  { x: 160, y: 362, width: 150, height: 112 },
  { x: 320, y: 362, width: 150, height: 112 },
  { x: 480, y: 362, width: 150, height: 112 },
];

export const COOP: Box = { x: 690, y: 112, width: 210, height: 206 };

export const HEN_SLOTS: readonly Point[] = [
  { x: 752, y: 334 },
  { x: 804, y: 334 },
  { x: 726, y: 382 },
  { x: 778, y: 382 },
  { x: 830, y: 382 },
  { x: 700, y: 334 },
  { x: 856, y: 334 },
  { x: 674, y: 382 },
];

export const SAWMILL: Box = { x: 960, y: 150, width: 220, height: 196 };

export const STAND: Box = { x: 1222, y: 248, width: 176, height: 194 };

export const PULL_OFF: Box = { x: 1236, y: 494, width: 218, height: 144 };

export const PARKED_CAR_SLOTS: readonly ParkedCarSlot[] = [
  { x: 1250, y: 552, angle: -4, paint: "#3f6f8f" },
  { x: 1320, y: 560, angle: 3, paint: "#d9a43a" },
  { x: 1390, y: 552, angle: -2, paint: "#6f8b46" },
];

export const DRIVING_CAR_SLOTS: readonly DrivingCarSlot[] = [
  { restDistance: "18%", delaySeconds: 0, paint: "#b8452f" },
  { restDistance: "44%", delaySeconds: -7, paint: "#2f5d8a" },
  { restDistance: "64%", delaySeconds: -14, paint: "#7a4f8c" },
  { restDistance: "6%", delaySeconds: -21, paint: "#c9772b" },
  { restDistance: "30%", delaySeconds: -28, paint: "#c45c28" },
  { restDistance: "82%", delaySeconds: -35, paint: "#e08a3a" },
];

export const TREES: readonly Point[] = [
  { x: 150, y: 500 },
  { x: 470, y: 772 },
  { x: 502, y: 792 },
  { x: 872, y: 768 },
  { x: 906, y: 790 },
  { x: 1300, y: 760 },
  { x: 1414, y: 690 },
  { x: 1430, y: 736 },
];
