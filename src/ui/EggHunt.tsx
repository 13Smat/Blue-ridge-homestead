import type { CSSProperties } from "react";
import { eggHunt as eggHuntRules } from "../sim/index.ts";
import type { EggSpot, MiniGameOffer } from "../sim/index.ts";
import type { MiniGameNotice } from "./useHomestead.ts";
import "./eggHunt.css";

const promptStyle: CSSProperties = {
  left: "49.7%",
  top: "23.9%",
  minWidth: 48,
  minHeight: 48,
};

export function EggHunt({
  offer,
  notice,
  onOpen,
  onTap,
  onDismiss,
}: {
  readonly offer: MiniGameOffer;
  readonly notice: MiniGameNotice | null;
  readonly onOpen: () => void;
  readonly onTap: (spotId: number) => void;
  readonly onDismiss: () => void;
}) {
  const eggNotice = notice?.game === "egg_hunt" ? notice : null;
  const hunting = offer.phase === "hunting" ? offer : null;
  const prompt = offer.phase === "ready" && offer.game === "egg_hunt";
  if (!prompt && hunting === null && eggNotice === null) {
    return null;
  }
  return (
    <div className="egg-hunt" data-egg-hunt="overlay">
      {prompt ? (
        <button
          type="button"
          className="egg-hunt__prompt"
          data-egg-hunt="prompt"
          style={promptStyle}
          aria-label="The hens laid a clutch. Tap to hunt for eggs."
          onClick={onOpen}
        >
          A clutch!
        </button>
      ) : null}
      {hunting !== null ? <HuntField hunt={hunting} onTap={onTap} /> : null}
      {eggNotice !== null ? <HuntResult notice={eggNotice} onDismiss={onDismiss} /> : null}
    </div>
  );
}

function HuntField({
  hunt,
  onTap,
}: {
  readonly hunt: Extract<MiniGameOffer, { phase: "hunting" }>;
  readonly onTap: (spotId: number) => void;
}) {
  const tapped = new Set(hunt.tapped);
  const visible = hunt.spots.filter((spot) => spot.appearMs <= hunt.elapsedMs && !tapped.has(spot.id));
  const progress = Math.min(100, Math.round((hunt.elapsedMs / eggHuntRules.durationMs) * 100));
  return (
    <div data-egg-hunt="field">
      <p className="egg-hunt__banner">Tap the eggs</p>
      <div
        className="egg-hunt__bar"
        role="progressbar"
        aria-label="Egg hunt"
        aria-valuemin={0}
        aria-valuemax={eggHuntRules.durationMs}
        aria-valuenow={hunt.elapsedMs}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      {visible.map((spot) => (
        <button
          key={spot.id}
          type="button"
          className={spot.golden ? "egg-hunt__egg egg-hunt__egg--golden" : "egg-hunt__egg"}
          data-egg-hunt="egg"
          data-spot={spot.id}
          data-golden={spot.golden ? "true" : "false"}
          style={spotStyle(spot)}
          aria-label={spot.golden ? "Golden egg" : "Egg"}
          onClick={() => onTap(spot.id)}
        >
          <EggToken golden={spot.golden} />
        </button>
      ))}
    </div>
  );
}

function HuntResult({
  notice,
  onDismiss,
}: {
  readonly notice: Extract<MiniGameNotice, { game: "egg_hunt" }>;
  readonly onDismiss: () => void;
}) {
  return (
    <div className="egg-hunt__card" data-egg-hunt="result" data-reward={notice.reward} role="status">
      <p>{resultLine(notice)}</p>
      <button type="button" data-egg-hunt="dismiss" style={{ minWidth: 48, minHeight: 48 }} onClick={onDismiss}>
        OK
      </button>
    </div>
  );
}

function resultLine(notice: Extract<MiniGameNotice, { game: "egg_hunt" }>): string {
  const count = notice.reward === 1 ? "1 egg" : `${notice.reward} eggs`;
  if (notice.golden > 0) {
    return `The hens saved ${count} for you. One of them is golden.`;
  }
  return `The hens saved ${count} for you.`;
}

function spotStyle(spot: EggSpot): CSSProperties {
  return {
    left: `${8 + (spot.x / 1000) * 84}%`,
    top: `${18 + (spot.y / 1000) * 70}%`,
    minWidth: 48,
    minHeight: 48,
  };
}

function EggToken({ golden }: { readonly golden: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="26" rx="14" ry="18" fill={golden ? "#f0c84a" : "#f7f1df"} stroke="#6b3a2a" strokeWidth="2" />
    </svg>
  );
}
