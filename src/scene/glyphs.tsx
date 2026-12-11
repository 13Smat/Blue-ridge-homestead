import type { SVGProps } from "react";
import { ink } from "./ink.ts";
import type { CropKind } from "./model.ts";

export type CropStage = "sprout" | "leaf" | "fruit" | "ripe";

const stroke = {
  stroke: ink.ink,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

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

function Sprout() {
  return (
    <g>
      <path d="M60 34 V20" {...stroke} strokeWidth="1.7" />
      <path d="M60 24 C50 16 44 22 48 28 C54 26 58 28 60 24 Z" fill={ink.leaf} {...stroke} strokeWidth="1.3" />
      <path d="M60 22 C70 12 78 18 74 26 C68 22 62 24 60 22 Z" fill={ink.leaf} {...stroke} strokeWidth="1.3" />
    </g>
  );
}

function BeanPod({ x, y }: { readonly x: number; readonly y: number }) {
  return (
    <path
      d="M0 7 C1 0 9 0 10 5 C7 3 3 5 0 8 Z"
      fill={ink.bean}
      {...stroke}
      strokeWidth="1.1"
      transform={`translate(${x} ${y})`}
    />
  );
}

function BeansPlant({ stage }: { readonly stage: CropStage }) {
  if (stage === "sprout") {
    return <Sprout />;
  }
  const pods = stage === "fruit" || stage === "ripe";
  return (
    <g>
      <path d="M60 34 V24" {...stroke} strokeWidth="1.6" />
      <path
        d="M36 28 C38 14 56 12 60 22 C64 12 82 14 84 28 C76 24 68 32 60 26 C52 32 44 24 36 28 Z"
        fill={ink.leaf}
        {...stroke}
        strokeWidth="1.4"
      />
      <path d="M46 22 C50 12 70 10 74 20 C66 16 54 18 46 22 Z" fill={ink.leafDark} {...stroke} strokeWidth="1.2" />
      {pods ? <BeanPod x={44} y={20} /> : null}
      {pods ? <BeanPod x={64} y={18} /> : null}
      {stage === "ripe" ? <BeanPod x={54} y={12} /> : null}
      {stage === "ripe" ? <BeanPod x={72} y={24} /> : null}
    </g>
  );
}

function CornEar({ x, y, tilt }: { readonly x: number; readonly y: number; readonly tilt: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <path d="M0 12 C-1 4 4 0 8 1 C12 2 13 8 10 14 C7 13 3 14 0 12 Z" fill={ink.husk} {...stroke} strokeWidth="1" />
      <path d="M3 11 C3 4 6 2 8 4 C9 8 7 12 3 11 Z" fill={ink.corn} {...stroke} strokeWidth="0.9" />
    </g>
  );
}

function CornPlant({ stage }: { readonly stage: CropStage }) {
  if (stage === "sprout") {
    return <Sprout />;
  }
  const ears = stage === "fruit" || stage === "ripe";
  return (
    <g>
      <path d="M60 34 V5" {...stroke} strokeWidth="2" />
      <path d="M60 24 C42 22 36 14 46 12 C52 16 58 18 60 24 Z" fill={ink.husk} {...stroke} strokeWidth="1.2" />
      <path d="M60 16 C78 12 84 6 74 5 C70 10 64 12 60 16 Z" fill={ink.leaf} {...stroke} strokeWidth="1.2" />
      {ears ? <CornEar x={46} y={12} tilt={24} /> : null}
      {stage === "ripe" ? <CornEar x={64} y={10} tilt={-18} /> : null}
    </g>
  );
}

function SquashFruit({ x, y, scale }: { readonly x: number; readonly y: number; readonly scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M2 8 C2 3 8 1 11 4 C16 1 18 6 16 10 C14 14 4 14 2 8 Z" fill={ink.squash} {...stroke} strokeWidth="1.1" />
      <path d="M10 4 C10 1 12 0 13 2" fill="none" stroke={ink.leafDark} strokeWidth="1.1" strokeLinecap="round" />
    </g>
  );
}

function SquashPlant({ stage }: { readonly stage: CropStage }) {
  if (stage === "sprout") {
    return <Sprout />;
  }
  const fruit = stage === "fruit" || stage === "ripe";
  return (
    <g>
      <path
        d="M14 28 C34 32 42 20 60 26 C78 32 88 18 108 24"
        fill="none"
        {...stroke}
        strokeWidth="2"
      />
      <path d="M34 26 C28 16 40 14 42 22 Z" fill={ink.leaf} {...stroke} strokeWidth="1.2" />
      <path d="M78 24 C74 14 88 12 86 22 Z" fill={ink.leafDark} {...stroke} strokeWidth="1.2" />
      {fruit ? <SquashFruit x={48} y={16} scale={1} /> : null}
      {stage === "ripe" ? <SquashFruit x={86} y={14} scale={0.9} /> : null}
    </g>
  );
}

const plants = {
  beans: BeansPlant,
  corn: CornPlant,
  squash: SquashPlant,
} as const;

export function CropArt({
  crop,
  stage,
  ...rest
}: { readonly crop: CropKind; readonly stage: CropStage } & SVGProps<SVGSVGElement>) {
  const Plant = plants[crop];
  return (
    <svg viewBox="0 0 120 36" aria-hidden="true" {...rest}>
      <Plant stage={stage} />
      {stage === "ripe" ? (
        <path d="M102 10 l4 4 l8 -8" fill="none" stroke={ink.gold} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
    </svg>
  );
}

function PodMark() {
  return (
    <g>
      <path d="M7 24 C8 10 20 8 25 14 C21 12 12 16 9 26 Z" fill={ink.bean} {...stroke} strokeWidth="1.6" />
      <path d="M12 20 C16 16 20 16 22 18" fill="none" stroke={ink.leafDark} strokeWidth="1" strokeLinecap="round" />
    </g>
  );
}

function EarMark() {
  return (
    <g>
      <path d="M8 26 C6 12 14 6 18 8 C24 10 24 20 18 28 C14 26 10 28 8 26 Z" fill={ink.husk} {...stroke} strokeWidth="1.5" />
      <path d="M12 24 C12 12 16 10 18 12 C20 18 16 24 12 24 Z" fill={ink.corn} {...stroke} strokeWidth="1.2" />
      <path d="M14 15 H17 M14 18 H17 M14 21 H16" stroke={ink.ink} strokeWidth="0.7" strokeLinecap="round" />
    </g>
  );
}

function SquashMark() {
  return (
    <g>
      <path d="M6 20 C6 12 14 8 18 13 C24 8 28 14 26 21 C24 28 10 28 6 20 Z" fill={ink.squash} {...stroke} strokeWidth="1.6" />
      <path d="M17 13 C17 7 20 5 22 8" fill="none" stroke={ink.leafDark} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

const produce = {
  beans: PodMark,
  corn: EarMark,
  squash: SquashMark,
} as const;

export function ProduceArt({ crop, ...rest }: { readonly crop: CropKind } & SVGProps<SVGSVGElement>) {
  const Mark = produce[crop];
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...rest}>
      <Mark />
    </svg>
  );
}

export function HenGlyph({ pose }: { readonly pose: "idle" | "hungry" }) {
  if (pose === "hungry") {
    return (
      <g>
        <path d="M50 30 C60 24 66 28 62 36 C56 34 52 32 50 30 Z" fill={ink.hen} {...stroke} strokeWidth="1.5" />
        <ellipse cx="42" cy="36" rx="13" ry="8" fill={ink.hen} {...stroke} strokeWidth="1.6" />
        <path d="M36 34 C42 31 48 33 48 37 C44 39 38 38 36 34 Z" fill={ink.paper} {...stroke} strokeWidth="1.2" />
        <circle cx="24" cy="32" r="8" fill={ink.hen} {...stroke} strokeWidth="1.6" />
        <path d="M20 26 Q24 20 28 26 Q24 23 20 26 Z" fill={ink.comb} {...stroke} strokeWidth="1" />
        <polygon points="8,33 16,29 16,36" fill={ink.beak} stroke={ink.ink} strokeWidth="1" />
        <circle cx="15" cy="35" r="1.5" fill={ink.comb} />
        <circle cx="21" cy="31" r="1.2" fill={ink.ink} />
        <path d="M36 44 V54 M44 44 V54" {...stroke} strokeWidth="1.7" />
        <path d="M32 54 H40 M40 54 H48 M33 54 l-2 3 M37 54 v3 M43 54 v3 M47 54 l2 3" {...stroke} strokeWidth="1.3" />
      </g>
    );
  }
  return (
    <g>
      <path d="M52 22 C64 14 68 22 62 32 C56 30 54 26 52 24 Z" fill={ink.hen} {...stroke} strokeWidth="1.5" />
      <ellipse cx="40" cy="30" rx="16" ry="12" fill={ink.hen} {...stroke} strokeWidth="1.6" />
      <path d="M32 26 C40 22 50 24 52 32 C46 36 34 36 32 26 Z" fill={ink.paper} {...stroke} strokeWidth="1.3" />
      <circle cx="22" cy="18" r="9" fill={ink.hen} {...stroke} strokeWidth="1.6" />
      <path d="M16 12 Q22 2 28 12 Q22 8 16 12 Z" fill={ink.comb} {...stroke} strokeWidth="1.1" />
      <polygon points="4,18 14,14 14,22" fill={ink.beak} stroke={ink.ink} strokeWidth="1" />
      <circle cx="14" cy="22" r="1.7" fill={ink.comb} />
      <circle cx="18" cy="17" r="1.3" fill={ink.ink} />
      <path d="M32 41 V54 M42 41 V54" {...stroke} strokeWidth="1.8" />
      <path d="M28 54 H36 M38 54 H48 M29 54 l-2 3 M33 54 v3 M41 54 v3 M46 54 l2 3" {...stroke} strokeWidth="1.4" />
    </g>
  );
}

export function EggGlyph({
  golden = false,
  ...rest
}: { readonly golden?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...rest}>
      <path d="M12 40 C18 43 30 43 36 40" fill="none" stroke={ink.straw} strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M24 6 C33 6 38 16 38 26 C38 36 32 42 24 42 C16 42 10 36 10 26 C10 16 15 6 24 6 Z"
        fill={golden ? ink.gold : ink.egg}
        {...stroke}
        strokeWidth="1.7"
      />
      <path d="M18 16 C16 20 18 22 21 19" fill="none" stroke={ink.paper} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ScoopGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" {...props}>
      <path d="M5 21 C8 28 20 28 23 19 C25 12 16 9 12 15 C9 19 7 19 5 21 Z" fill={ink.board} {...stroke} strokeWidth="1.6" />
      <path d="M19 14 L28 5" stroke={ink.wood} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M19 14 L28 5" {...stroke} strokeWidth="1.2" />
    </svg>
  );
}

const kernels = [
  [8, 20],
  [16, 12],
  [24, 22],
  [32, 10],
  [40, 18],
  [48, 12],
  [14, 26],
  [36, 26],
  [22, 8],
  [44, 24],
] as const;

export function GrainGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 56 32" aria-hidden="true" {...props}>
      {kernels.map(([x, y], index) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx="2.3"
          ry="1.4"
          fill={index % 2 === 0 ? ink.corn : ink.straw}
          stroke={ink.ink}
          strokeWidth="0.7"
          transform={`rotate(${index * 17} ${x} ${y})`}
        />
      ))}
    </svg>
  );
}

export function NestArt(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 32" aria-hidden="true" {...props}>
      <path d="M4 12 H44 L41 28 H7 Z" fill={ink.wood} {...stroke} strokeWidth="1.6" />
      <path d="M8 18 C14 12 20 22 26 14 C32 22 38 12 42 18" fill="none" stroke={ink.straw} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10 23 C16 17 22 25 30 17 C36 23 40 19 42 23" fill="none" stroke={ink.straw} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
