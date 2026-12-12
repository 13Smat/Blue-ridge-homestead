import type { CSSProperties } from "react";
import { EggGlyph, ProduceArt } from "../scene/glyphs.tsx";
import { ink } from "../scene/ink.ts";
import { currentRushCustomer, standRush as standRushRules } from "../sim/index.ts";
import type { MiniGameOffer, StandGood } from "../sim/index.ts";
import { formatMoney } from "./present.ts";
import type { MiniGameNotice } from "./useHomestead.ts";
import "./standRush.css";

const promptStyle: CSSProperties = {
  left: "82%",
  top: "38%",
  minWidth: 48,
  minHeight: 48,
};

const goodLabel: Record<StandGood, string> = {
  beans: "Beans",
  eggs: "Eggs",
  corn: "Corn",
  squash: "Squash",
};

export function StandRush({
  offer,
  goods,
  notice,
  onOpen,
  onServe,
  onDismiss,
}: {
  readonly offer: MiniGameOffer;
  readonly goods: readonly StandGood[];
  readonly notice: MiniGameNotice | null;
  readonly onOpen: () => void;
  readonly onServe: (good: StandGood) => void;
  readonly onDismiss: () => void;
}) {
  const rushNotice = notice?.game === "stand_rush" ? notice : null;
  const rushing = offer.phase === "rushing" ? offer : null;
  const prompt = offer.phase === "ready" && offer.game === "stand_rush";
  if (!prompt && rushing === null && rushNotice === null) {
    return null;
  }
  return (
    <div className="stand-rush" data-stand-rush="overlay">
      {prompt ? (
        <button
          type="button"
          className="stand-rush__prompt"
          data-stand-rush="prompt"
          style={promptStyle}
          aria-label="A customer pulled up to the stand."
          onClick={onOpen}
        >
          A customer!
        </button>
      ) : null}
      {rushing !== null ? <RushField offer={rushing} goods={goods} onServe={onServe} /> : null}
      {rushNotice !== null ? <RushResult notice={rushNotice} onDismiss={onDismiss} /> : null}
    </div>
  );
}

function RushField({
  offer,
  goods,
  onServe,
}: {
  readonly offer: Extract<MiniGameOffer, { phase: "rushing" }>;
  readonly goods: readonly StandGood[];
  readonly onServe: (good: StandGood) => void;
}) {
  const progress = Math.min(100, Math.round((offer.elapsedMs / standRushRules.durationMs) * 100));
  const current = currentRushCustomer(offer);
  return (
    <div data-stand-rush="field">
      <p className="stand-rush__banner">Tap the matching crate</p>
      <div
        className="stand-rush__bar"
        role="progressbar"
        aria-label="Stand rush"
        aria-valuemin={0}
        aria-valuemax={standRushRules.durationMs}
        aria-valuenow={offer.elapsedMs}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      {current !== undefined ? (
        <p className="stand-rush__bubble" data-stand-rush="bubble" data-good={current.want}>
          <CarMark />
          <span>{goodLabel[current.want]}</span>
        </p>
      ) : null}
      {goods.map((good, index) => (
        <button
          key={good}
          type="button"
          className="stand-rush__crate"
          data-stand-rush="crate"
          data-good={good}
          style={crateStyle(index, goods.length)}
          aria-label={`Serve ${goodLabel[good].toLowerCase()}`}
          onClick={() => onServe(good)}
        >
          <CrateToken good={good} />
          <span>{goodLabel[good]}</span>
        </button>
      ))}
    </div>
  );
}

function RushResult({
  notice,
  onDismiss,
}: {
  readonly notice: Extract<MiniGameNotice, { game: "stand_rush" }>;
  readonly onDismiss: () => void;
}) {
  return (
    <div className="stand-rush__card" data-stand-rush="result" data-reward={notice.reward} role="status">
      <p>{resultLine(notice)}</p>
      <button type="button" data-stand-rush="dismiss" style={{ minWidth: 48, minHeight: 48 }} onClick={onDismiss}>
        OK
      </button>
    </div>
  );
}

function resultLine(notice: Extract<MiniGameNotice, { game: "stand_rush" }>): string {
  const paid = formatMoney(notice.reward);
  if (notice.streak >= standRushRules.customerCount) {
    return `The stand took in ${paid}, with a little extra for a perfect streak.`;
  }
  if (notice.served === 0) {
    return `The stand had a quiet spell. You made ${paid}.`;
  }
  return `The stand took in ${paid}.`;
}

function crateStyle(index: number, count: number): CSSProperties {
  return {
    left: `${((index + 1) / (count + 1)) * 100}%`,
    minWidth: 48,
    minHeight: 48,
  };
}

function CarMark() {
  return (
    <svg className="stand-rush__car" viewBox="0 0 48 24" aria-hidden="true">
      <path d="M8 16h26l5-7H16l-4 7z" fill={ink.paper} stroke={ink.ink} strokeWidth="2" />
      <circle cx="16" cy="18" r="3" fill={ink.ink} />
      <circle cx="32" cy="18" r="3" fill={ink.ink} />
    </svg>
  );
}

function CrateToken({ good }: { readonly good: StandGood }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect x="6" y="18" width="36" height="22" fill={ink.board} stroke={ink.ink} strokeWidth="2" />
      <path d="M6 26h36M16 18v22M30 18v22" stroke={ink.ink} strokeWidth="2" />
      {good === "eggs" ? (
        <EggGlyph x="15" y="1" width="18" height="18" />
      ) : (
        <ProduceArt crop={good} x="15" y="1" width="18" height="18" />
      )}
    </svg>
  );
}
