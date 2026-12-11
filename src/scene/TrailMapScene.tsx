import type { CSSProperties, ReactNode } from "react";
import {
  BED_SLOTS,
  BOARD,
  CASH_STAMP,
  COOP,
  DRIVE_SECONDS,
  DRIVING_CAR_SLOTS,
  HEN_SLOTS,
  LEGEND,
  PAPER,
  PARKED_CAR_SLOTS,
  PULL_OFF,
  ROAD_D,
  ROAD_LABEL,
  SAWMILL,
  STAND,
  TITLE_STAMP,
  TREES,
} from "./geometry.ts";
import type { Box } from "./geometry.ts";
import { CropArt, EggGlyph, HenGlyph, NestArt, ProduceArt } from "./glyphs.tsx";
import { cropNames, cropStage, ink } from "./ink.ts";

import { presentTrailMap } from "./model.ts";
import type { CropKind, TrailMapSceneModel, TrailPantry } from "./model.ts";
import "./trail-map.css";

const CROP_PAINT: Record<CropKind, string> = {
  beans: "#4f7a32",
  corn: "#e2b437",
  squash: "#d9752b",
};

const CONTOURS = [
  "M 452 742 C 462 690, 560 668, 642 680 C 712 690, 742 730, 716 772 C 690 808, 560 812, 500 796 C 462 786, 446 766, 452 742 Z",
  "M 520 738 C 528 712, 586 700, 630 710 C 668 718, 678 742, 660 760 C 640 778, 578 780, 546 770 C 524 762, 516 750, 520 738 Z",
  "M 984 730 C 1000 684, 1110 670, 1190 686 C 1262 700, 1282 744, 1250 778 C 1218 810, 1090 812, 1030 796 C 990 784, 976 756, 984 730 Z",
  "M 1060 734 C 1070 712, 1124 704, 1166 714 C 1200 722, 1208 746, 1188 762 C 1166 778, 1104 778, 1078 766 C 1060 758, 1054 746, 1060 734 Z",
  "M 640 236 C 660 150, 820 96, 960 104 C 1110 112, 1210 170, 1200 246 C 1190 318, 1060 350, 920 344 C 780 338, 626 310, 640 236 Z",
  "M 760 232 C 772 178, 870 150, 950 156 C 1040 162, 1092 200, 1084 246 C 1076 290, 1000 304, 924 300 C 846 296, 750 280, 760 232 Z",
] as const;

function boxStyle(box: Box): CSSProperties {
  return { left: box.x, top: box.y, width: box.width, height: box.height };
}

export function TrailMapScene({
  model,
  rush = false,
  ripe = false,
  hungry = false,
  localHour,
  onBedSelect,
  hud,
  overlay,
}: {
  readonly model: TrailMapSceneModel;
  readonly rush?: boolean;
  readonly ripe?: boolean;
  readonly hungry?: boolean;
  readonly localHour?: number;
  readonly onBedSelect?: (index: number) => void;
  readonly hud?: ReactNode;
  readonly overlay?: ReactNode;
}) {
  const presentation = presentTrailMap(model);
  const showFog =
    typeof localHour === "number" && Number.isFinite(localHour) && localHour >= 5 && localHour < 9;
  const drivingCount = Math.min(DRIVING_CAR_SLOTS.length, presentation.carsOnRoad + (rush ? 2 : 0));
  return (
    <div className="trail-map">
      <div className="trail-map__frame">
        <div className={rush ? "trail-map__scene trail-map--rush" : "trail-map__scene"}>
          <MapBoard />
          <div className="trail-map__stamp trail-map__title" style={{ left: TITLE_STAMP.x, top: TITLE_STAMP.y }}>
            <span className="trail-map__title-main">Blue Ridge Parkway</span>
            <span className="trail-map__title-sub">Trail map</span>
          </div>
          {rush && (
            <div className="trail-map__stamp" data-piece="rush-banner" style={{ left: 470, top: 14 }}>
              Leaf-peepers on the Parkway!
            </div>
          )}
          {hud === undefined && (
            <div
              className="trail-map__stamp trail-map__cash"
              data-piece="cash"
              style={{
                top: CASH_STAMP.y,
                right: BOARD.width - CASH_STAMP.x - CASH_STAMP.width,
                minWidth: CASH_STAMP.width,
                minHeight: CASH_STAMP.height,
              }}
            >
              {presentation.cashLabel}
            </div>
          )}
          <div
            className="trail-map__stamp trail-map__road-label"
            style={{ left: ROAD_LABEL.x, top: ROAD_LABEL.y, rotate: `${ROAD_LABEL.angle}deg` }}
          >
            Blue Ridge Parkway
          </div>
          <Legend />
          {presentation.beds.map((bed, index) => (
            <button
              key={index}
              type="button"
              className={ripe ? "trail-map__piece trail-map__bed trail-map__bed--ripe" : "trail-map__piece trail-map__bed"}
              data-piece="bed"
              data-crop={bed.crop}
              data-bed={index}
              aria-label={`Bed ${index + 1}, ${bed.crop}`}
              style={boxStyle(BED_SLOTS[index])}
              onClick={() => onBedSelect?.(index)}
            >
              <BedArt crop={bed.crop} progressMs={bed.progressMs ?? 0} growMs={bed.growMs ?? 0} ripe={ripe} />
              <span className="trail-map__stamp trail-map__nameplate">{cropNames[bed.crop]}</span>
            </button>
          ))}
          <Piece piece="coop" box={COOP} label="Coop">
            <CoopArt />
          </Piece>
          <div className="trail-map__flock">
            {HEN_SLOTS.slice(0, presentation.henCount).map((slot, index) => (
              <svg
                key={index}
                className={hungry ? "trail-map__hen trail-map__hen--hungry" : "trail-map__hen"}
                data-piece="hen"
                style={{ left: slot.x, top: slot.y }}
                width="68"
                height="58"
                viewBox="0 0 68 58"
                aria-hidden="true"
              >
                <HenGlyph pose={hungry ? "hungry" : "idle"} />
              </svg>
            ))}
          </div>
          {presentation.showSawmill && (
            <Piece piece="sawmill" box={SAWMILL} label="Sawmill">
              <SawmillArt />
            </Piece>
          )}
          <Piece piece="stand" box={STAND} label="Stand">
            <StandArt pantry={presentation.pantry} eggs={presentation.eggs} />
          </Piece>
          {PARKED_CAR_SLOTS.slice(0, presentation.carsAtStand).map((slot, index) => (
            <div
              key={index}
              className="trail-map__car"
              data-piece="car-parked"
              style={{ left: slot.x, top: slot.y, rotate: `${slot.angle}deg` }}
            >
              <CarArt paint={slot.paint} />
            </div>
          ))}
          {DRIVING_CAR_SLOTS.slice(0, drivingCount).map((slot, index) => (
            <div
              key={index}
              className="trail-map__car trail-map__car--driving"
              data-piece="car-driving"
              style={{
                offsetPath: `path("${ROAD_D}")`,
                offsetDistance: slot.restDistance,
                animationDuration: `${DRIVE_SECONDS}s`,
                animationDelay: `${slot.delaySeconds}s`,
              }}
            >
              <CarArt paint={slot.paint} />
            </div>
          ))}
          {showFog && <div className="trail-map__fog" data-piece="fog" />}
        </div>
        {hud}
        {overlay}
      </div>
    </div>
  );
}

function Piece({
  piece,
  box,
  label,
  children,
}: {
  readonly piece: string;
  readonly box: Box;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="trail-map__piece" data-piece={piece} style={boxStyle(box)}>
      {children}
      <span className="trail-map__stamp trail-map__nameplate">{label}</span>
    </div>
  );
}

function MapBoard() {
  return (
    <svg
      className="trail-map__board"
      width={BOARD.width}
      height={BOARD.height}
      viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="trail-map-paper-tone" cx="50%" cy="46%" r="70%">
          <stop offset="0%" stopColor="#f6ead0" />
          <stop offset="70%" stopColor="#efdcb4" />
          <stop offset="100%" stopColor="#d8b884" />
        </radialGradient>
        <filter id="trail-map-paper-edge" x="-4%" y="-6%" width="108%" height="114%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="4" result="tear" />
          <feDisplacementMap in="SourceGraphic" in2="tear" scale="12" xChannelSelector="R" yChannelSelector="G" />
          <feDropShadow dx="6" dy="12" stdDeviation="9" floodColor="#1a0d05" floodOpacity="0.55" />
        </filter>
        <filter id="trail-map-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="11" result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.16  0.9 0 0 0 -0.32"
            result="specks"
          />
          <feComposite in="specks" in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="trail-map-mottle" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="23" result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.6  0 0 0 0 0.42  0 0 0 0 0.2  0.7 0 0 0 -0.22"
            result="mottle"
          />
          <feComposite in="mottle" in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="trail-map-prop-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="6" dy="10" stdDeviation="6" floodColor="#1a0d05" floodOpacity="0.5" />
        </filter>
      </defs>

      <g filter="url(#trail-map-paper-edge)">
        <rect x={PAPER.x} y={PAPER.y} width={PAPER.width} height={PAPER.height} fill="url(#trail-map-paper-tone)" />
        <rect
          x={PAPER.x}
          y={PAPER.y}
          width={PAPER.width}
          height={PAPER.height}
          fill="#000"
          filter="url(#trail-map-mottle)"
        />
        <rect
          x={PAPER.x}
          y={PAPER.y}
          width={PAPER.width}
          height={PAPER.height}
          fill="#000"
          filter="url(#trail-map-grain)"
        />
        <ellipse className="trail-map__stain" cx="1330" cy="700" rx="40" ry="35" />
        <ellipse className="trail-map__stain trail-map__stain--blot" cx="330" cy="505" rx="80" ry="24" />
      </g>

      <g className="trail-map__contours">
        {CONTOURS.map((d, index) => (
          <path key={index} d={d} />
        ))}
      </g>

      <g className="trail-map__trees">
        {TREES.map((tree, index) => (
          <g key={index} transform={`translate(${tree.x} ${tree.y})`}>
            <rect x="-3" y="34" width="6" height="9" />
            <polygon points="0,0 -15,36 15,36" />
          </g>
        ))}
      </g>

      <rect
        className="trail-map__pull-off"
        x={PULL_OFF.x}
        y={PULL_OFF.y}
        width={PULL_OFF.width}
        height={PULL_OFF.height}
        rx="22"
      />
      <path className="trail-map__road-edge" d={ROAD_D} />
      <path className="trail-map__road-bed" data-piece="road" d={ROAD_D} />
      <path className="trail-map__road-line" d={ROAD_D} />
      <MapDressing />

      <g filter="url(#trail-map-prop-shadow)">
        <g transform="translate(58 450) rotate(-6)">
          <polygon points="-13,-226 13,-226 0,-286" fill="#e8c999" stroke="#6b4a2a" strokeWidth="2" />
          <polygon points="-4.5,-266 4.5,-266 0,-286" fill="#34302c" />
          <rect x="-13" y="-226" width="26" height="398" fill="#e5b33a" stroke="#8a6420" strokeWidth="2" />
          <rect x="-4" y="-226" width="8" height="398" fill="#d29f2a" />
          <rect x="-13" y="172" width="26" height="30" fill="#bdb7a6" stroke="#6d675a" strokeWidth="2" />
          <rect x="-13" y="202" width="26" height="34" rx="7" fill="#d88a86" stroke="#8a4f4a" strokeWidth="2" />
        </g>
        <g transform="translate(1534 116)">
          <rect
            x="-14"
            y="44"
            width="28"
            height="46"
            rx="14"
            fill="none"
            stroke="#ece5d6"
            strokeWidth="11"
            transform="rotate(18)"
          />
          <circle r="62" fill="#f1ece0" stroke="#bdb19c" strokeWidth="3" />
          <circle r="48" fill="#4a2b17" stroke="#6f4425" strokeWidth="4" />
          <ellipse cx="-14" cy="-16" rx="18" ry="9" fill="#fff" opacity="0.16" transform="rotate(-30)" />
        </g>
        <g transform="translate(1530 792)">
          <circle cy="-62" r="9" fill="none" stroke="#9a7230" strokeWidth="5" />
          <circle r="56" fill="#b8893a" stroke="#6f511c" strokeWidth="4" />
          <circle r="44" fill="#f1e6c8" stroke="#6f511c" strokeWidth="2" />
          <path d="M 0 -42 V -32 M 0 42 V 32 M -42 0 H -32 M 42 0 H 32" stroke="#2b2118" strokeWidth="3" />
          <polygon points="0,-34 8,0 -8,0" fill="#b8452f" />
          <polygon points="0,34 8,0 -8,0" fill="#2b2118" />
          <circle r="4" fill="#6f511c" />
        </g>
      </g>
    </svg>
  );
}

function MapDressing() {
  return (
    <g className="trail-map__dressing" pointerEvents="none">
      <path
        d="M120 160 C 300 96, 540 90, 780 128 C 1000 162, 1220 104, 1460 136 L 1460 70 L 120 70 Z"
        fill={ink.ridgeFar}
        opacity="0.72"
      />
      <path
        d="M120 142 C 360 108, 580 136, 820 104 C 1060 76, 1260 124, 1460 108 L 1460 70 L 120 70 Z"
        fill={ink.ridge}
        opacity="0.34"
      />
      <g fill="none" stroke={ink.ink} strokeWidth="2.2" strokeLinecap="round">
        <path d="M150 206 C 260 202, 380 210, 500 204 C 560 201, 600 208, 620 206" />
        <path d="M150 220 C 270 224, 390 214, 510 220 C 560 223, 600 216, 620 220" />
        <path d="M166 200 V228 M258 200 V228 M350 200 V228 M442 200 V228 M534 200 V228 M612 200 V228" />
      </g>
      <g transform="translate(1152 404)">
        <rect x="10" y="18" width="4" height="30" fill={ink.wood} stroke={ink.ink} strokeWidth="1.4" />
        <rect x="0" y="0" width="28" height="18" rx="2" fill={ink.paper} stroke={ink.ink} strokeWidth="1.6" />
        <path d="M1 2 L14 11 L27 2" fill="none" stroke={ink.ink} strokeWidth="1.2" />
        <rect x="24" y="6" width="7" height="5" fill={ink.awning} stroke={ink.ink} strokeWidth="1" />
      </g>
      <g transform="translate(420 700)">
        <path
          d="M24 52 C20 34 8 32 4 18 C14 24 18 14 22 4 C26 16 34 18 42 10 C34 28 32 36 28 52 Z"
          fill={ink.leafDark}
          stroke={ink.ink}
          strokeWidth="1.3"
        />
        <circle cx="8" cy="16" r="5" fill={ink.flower} stroke={ink.ink} strokeWidth="1" />
        <circle cx="22" cy="6" r="5" fill={ink.flower} stroke={ink.ink} strokeWidth="1" />
        <circle cx="38" cy="16" r="4.5" fill={ink.flower} stroke={ink.ink} strokeWidth="1" />
        <circle cx="18" cy="20" r="4" fill={ink.flower} stroke={ink.ink} strokeWidth="1" />
      </g>
    </g>
  );
}

function Legend() {
  return (
    <div className="trail-map__stamp trail-map__legend" style={boxStyle(LEGEND)}>
      <span className="trail-map__legend-title">Legend</span>
      <span className="trail-map__legend-row">
        <svg width="44" height="22" viewBox="0 0 44 22" aria-hidden="true">
          <path d="M 2 15 C 14 3, 28 19, 42 7" stroke="#6d4f2e" strokeWidth="11" fill="none" />
          <path d="M 2 15 C 14 3, 28 19, 42 7" stroke="#d6b77f" strokeWidth="7" fill="none" />
        </svg>
        Parkway
      </span>
      <span className="trail-map__legend-row">
        <svg width="44" height="22" viewBox="0 0 44 22" aria-hidden="true">
          <rect x="4" y="3" width="36" height="16" rx="2" fill="#6b4a2e" stroke="#8a5a32" strokeWidth="3" />
          <circle cx="15" cy="11" r="3.5" fill={CROP_PAINT.beans} />
          <circle cx="29" cy="11" r="3.5" fill={CROP_PAINT.squash} />
        </svg>
        Bed
      </span>
      <span className="trail-map__legend-row">
        <svg width="44" height="22" viewBox="0 0 44 22" aria-hidden="true">
          <rect x="8" y="9" width="28" height="12" fill="#a8713f" stroke="#5a4630" strokeWidth="2" />
          <polygon points="4,10 40,10 36,1 8,1" fill="#c0503a" stroke="#5a4630" strokeWidth="2" />
        </svg>
        Stand
      </span>
    </div>
  );
}

function BedArt({
  crop,
  progressMs,
  growMs,
  ripe,
}: {
  readonly crop: CropKind;
  readonly progressMs: number;
  readonly growMs: number;
  readonly ripe: boolean;
}) {
  return (
    <svg className="trail-map__art" width="150" height="74" viewBox="0 0 150 74" aria-hidden="true">
      <polygon className="trail-map__flap" points="6,62 144,62 136,73 14,73" />
      <rect x="8" y="10" width="134" height="40" rx="4" fill={ink.soil} stroke="#8a5a32" strokeWidth="6" />
      <CropArt crop={crop} stage={cropStage(progressMs, growMs, ripe)} x="12" y="12" width="126" height="36" />
      <rect x="4" y="46" width="142" height="16" rx="2" fill={ink.board} stroke="#5a4630" strokeWidth="2" />
      <line className="trail-map__fold" x1="4" y1="62" x2="146" y2="62" />
    </svg>
  );
}

function CoopArt() {
  return (
    <svg className="trail-map__art" width="210" height="166" viewBox="0 0 210 166" aria-hidden="true">
      <polygon className="trail-map__flap" points="24,154 186,154 176,165 34,165" />
      <rect x="28" y="62" width="154" height="92" fill={ink.paper} stroke={ink.ink} strokeWidth="2.4" />
      <path d="M28 86 H182 M28 108 H182" stroke={ink.board} strokeWidth="2" />
      <polygon points="16,66 105,14 194,66" fill={ink.wood} stroke={ink.ink} strokeWidth="2.4" />
      <rect x="90" y="96" width="30" height="58" rx="2" fill={ink.soil} stroke={ink.ink} strokeWidth="2" />
      <circle cx="112" cy="126" r="2" fill={ink.gold} />
      <NestArt x="40" y="114" width="44" height="30" />
      <NestArt x="128" y="114" width="44" height="30" />
      <line className="trail-map__fold" x1="28" y1="154" x2="182" y2="154" />
    </svg>
  );
}

function SawmillArt() {
  return (
    <svg className="trail-map__art" width="220" height="150" viewBox="0 0 220 150" aria-hidden="true">
      <polygon className="trail-map__flap" points="10,138 210,138 200,149 20,149" />
      <rect x="18" y="58" width="130" height="80" fill="#a07a4e" stroke="#4e3a24" strokeWidth="2.5" />
      <path d="M 44 58 V 138 M 70 58 V 138 M 96 58 V 138 M 122 58 V 138" stroke="#86643e" strokeWidth="2" />
      <polygon points="6,64 158,64 146,22 18,30" fill="#5d6b70" stroke="#33403f" strokeWidth="2.5" />
      <circle cx="83" cy="102" r="26" fill="#cfd2cc" stroke="#4b4f4c" strokeWidth="3" />
      <circle cx="83" cy="102" r="6" fill="#4b4f4c" />
      <g fill="#c59a62" stroke="#5a3e22" strokeWidth="2">
        <circle cx="168" cy="124" r="14" />
        <circle cx="196" cy="124" r="14" />
        <circle cx="182" cy="100" r="14" />
      </g>
      <g fill="none" stroke="#8a6238" strokeWidth="1.5">
        <circle cx="168" cy="124" r="6" />
        <circle cx="196" cy="124" r="6" />
        <circle cx="182" cy="100" r="6" />
      </g>
      <line className="trail-map__fold" x1="10" y1="138" x2="210" y2="138" />
    </svg>
  );
}

function shelfCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  if (count >= 4) {
    return 3;
  }
  return Math.trunc(count);
}

function ShelfGoods({
  kind,
  count,
  x,
  y,
}: {
  readonly kind: CropKind | "eggs";
  readonly count: number;
  readonly x: number;
  readonly y: number;
}) {
  return (
    <g>
      {Array.from({ length: shelfCount(count) }, (_, index) =>
        kind === "eggs" ? (
          <EggGlyph key={index} x={x + index * 22} y={y} width="24" height="24" />
        ) : (
          <ProduceArt key={index} crop={kind} x={x + index * 22} y={y} width="24" height="24" />
        ),
      )}
    </g>
  );
}

function StandArt({ pantry, eggs }: { readonly pantry: TrailPantry; readonly eggs: number }) {
  return (
    <svg className="trail-map__art" width="176" height="194" viewBox="0 0 176 194" aria-hidden="true">
      <polygon className="trail-map__flap" points="8,182 168,182 158,193 18,193" />
      <rect x="16" y="52" width="10" height="130" fill={ink.wood} stroke={ink.ink} strokeWidth="2" />
      <rect x="150" y="52" width="10" height="130" fill={ink.wood} stroke={ink.ink} strokeWidth="2" />
      <path
        d="M 4 50 H 172 V 66 Q 158 78 144 66 Q 130 78 116 66 Q 102 78 88 66 Q 74 78 60 66 Q 46 78 32 66 Q 18 78 4 66 Z"
        fill={ink.awning}
        stroke={ink.ink}
        strokeWidth="2.5"
      />
      <rect x="4" y="4" width="168" height="48" fill={ink.paper} stroke={ink.ink} strokeWidth="2.5" />
      <rect x="22" y="96" width="132" height="6" fill={ink.board} stroke={ink.ink} strokeWidth="1.4" />
      <rect x="22" y="124" width="132" height="6" fill={ink.board} stroke={ink.ink} strokeWidth="1.4" />
      <ShelfGoods kind="beans" count={pantry.beans} x={24} y={70} />
      <ShelfGoods kind="eggs" count={eggs} x={96} y={70} />
      <ShelfGoods kind="corn" count={pantry.corn} x={24} y={100} />
      <ShelfGoods kind="squash" count={pantry.squash} x={96} y={100} />
      <rect x="10" y="132" width="156" height="50" fill={ink.board} stroke={ink.ink} strokeWidth="2.5" />
      <line className="trail-map__fold" x1="8" y1="182" x2="168" y2="182" />
    </svg>
  );
}

function CarArt({ paint }: { readonly paint: string }) {
  return (
    <svg className="trail-map__art" width="64" height="36" viewBox="0 0 64 36" aria-hidden="true">
      <polygon points="14,15 22,3 44,3 53,15" fill={paint} stroke="#2b2118" strokeWidth="1.5" />
      <polygon points="21,14 26,7 40,7 46,14" fill="#e6eef0" />
      <rect x="2" y="14" width="60" height="14" rx="4" fill={paint} stroke="#2b2118" strokeWidth="1.5" />
      <rect x="56" y="17" width="5" height="4" fill="#f4e2a0" />
      <circle cx="16" cy="28" r="6" fill="#2b2420" />
      <circle cx="48" cy="28" r="6" fill="#2b2420" />
      <circle cx="16" cy="28" r="2" fill="#cfc6b0" />
      <circle cx="48" cy="28" r="2" fill="#cfc6b0" />
    </svg>
  );
}
