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
