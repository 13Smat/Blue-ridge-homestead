import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { chores, eggsReady, pickShareCents } from "../sim/index.ts";
import type { ChoreOffer } from "../sim/index.ts";
import { formatMoney } from "./present.ts";
import "./chores.css";

type Float = {
  readonly key: string;
  readonly label: string;
  readonly cents: number;
  readonly left: number;
  readonly top: number;
};

type ChoresProps = {
  readonly offer: ChoreOffer;
  readonly onPick: (plantId: number) => void;
  readonly onFeed: () => void;
  readonly onGather: (eggId: number) => void;
};

const HIT = { minWidth: 48, minHeight: 48 } as const;
const PLANT_COLORS = ["#4f7a32", "#e2b437", "#d9752b"] as const;

export function Chores({ offer, onPick, onFeed, onGather }: ChoresProps) {
  const [floats, setFloats] = useState<readonly Float[]>([]);
  const [heldFor, setHeldFor] = useState(0);
  const seen = useRef(new Set<string>());
  const dragging = useRef(false);
  const scooping = useRef(false);
  const offerId = offer.phase === "charging" ? 0 : offer.id;
  const holding = heldFor === offerId && offerId !== 0;

  function takeShare(kind: "plant" | "egg", id: number): number {
    const pool = poolOf(offer, kind);
    if (pool === null) {
      return -1;
    }
    const key = `${offerId}:${kind}:${id}`;
    if (seen.current.has(key)) {
      return -1;
    }
    const index = countPrefix(seen.current, `${offerId}:${kind}:`);
    seen.current.add(key);
    return pickShareCents(pool.reward, pool.count, index);
  }

  function spawn(key: string, cents: number, node: HTMLElement) {
    if (cents <= 0) {
      return;
    }
    const host = node.closest(".chore");
    const nodeBox = node.getBoundingClientRect();
    const hostBox = host instanceof HTMLElement ? host.getBoundingClientRect() : nodeBox;
    const next: Float = {
      key,
      label: `+${formatMoney(cents)}`,
      cents,
      left: nodeBox.left - hostBox.left + nodeBox.width / 2,
      top: nodeBox.top - hostBox.top,
    };
    setFloats((current) => [...current, next]);
  }

  function pick(id: number, node: HTMLElement) {
    const cents = takeShare("plant", id);
    if (cents < 0) {
      return;
    }
    spawn(`${offerId}:plant:${id}`, cents, node);
    onPick(id);
  }

  function gather(id: number, node: HTMLElement) {
    const cents = takeShare("egg", id);
    if (cents < 0) {
      return;
    }
    spawn(`${offerId}:egg:${id}`, cents, node);
    onGather(id);
  }

  function feed() {
    if (!(offer.phase === "offered" && offer.chore === "feed")) {
      return;
    }
    const key = `${offerId}:feed`;
    if (seen.current.has(key)) {
      return;
    }
    seen.current.add(key);
    onFeed();
  }

  function onGardenDown(event: ReactPointerEvent<HTMLDivElement>) {
    dragging.current = true;
    capture(event.currentTarget, event.pointerId);
    const plant = plantFrom(event);
    if (plant !== null) {
      pick(plant.id, plant.node);
    }
  }

  function onGardenMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging.current) {
      return;
    }
    const plant = plantFrom(event);
    if (plant !== null) {
      pick(plant.id, plant.node);
    }
  }

  function onCoopDown(event: ReactPointerEvent<HTMLDivElement>) {
    dragging.current = true;
    capture(event.currentTarget, event.pointerId);
    const hit = elementAt(event);
    if (hit?.closest("[data-chore='scoop']")) {
      scooping.current = true;
    }
    const egg = eggFrom(hit);
    if (egg !== null) {
      gather(egg.id, egg.node);
    }
  }

  function onCoopMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging.current || scooping.current) {
      return;
    }
    const egg = eggFrom(elementAt(event));
    if (egg !== null) {
      gather(egg.id, egg.node);
    }
  }

  function onCoopUp(event: ReactPointerEvent<HTMLDivElement>) {
    const wasScooping = scooping.current;
    dragging.current = false;
    scooping.current = false;
    if (!wasScooping) {
      return;
    }
    const hit = elementAt(event);
    if (hit?.closest("[data-chore='scoop'], [data-chore='yard']")) {
      feed();
    }
  }

  const banner = bannerFor(offer);
  const plants = plantIds(offer);
  const eggs = eggIds(offer);
  const showHarvest = plants.length > 0 || (offer.phase === "offered" && offer.chore === "harvest");
  const showFeed = offer.phase === "offered" && offer.chore === "feed" ? true : offer.phase === "feeding";
  if (!showHarvest && !showFeed && floats.length === 0) {
    return null;
  }

  return (
    <div className="chore" data-chore={showHarvest ? "harvest" : showFeed ? "feed" : "settled"}>
      {showHarvest ? (
        <div
          className={holding ? "chore__garden chore--holding" : "chore__garden"}
          onPointerDown={onGardenDown}
          onPointerMove={onGardenMove}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
        >
          <button
            type="button"
            className="chore__tool"
            data-chore="basket"
            aria-label="Pick up the basket"
            style={HIT}
            onPointerDown={() => setHeldFor(offerId)}
            onClick={() => setHeldFor(offerId)}
          >
            <BasketArt />
          </button>
          {plants.map((id) => (
            <button
              key={id}
              type="button"
              className="chore__plant"
              data-chore-plant={id}
              aria-label="Pick ripe plant"
              style={HIT}
              onClick={(event) => pick(id, event.currentTarget)}
            >
              <PlantArt color={PLANT_COLORS[id % PLANT_COLORS.length] ?? PLANT_COLORS[0]} />
            </button>
          ))}
        </div>
      ) : null}
      {showFeed ? (
        <div
          className="chore__coop"
          onPointerDown={onCoopDown}
          onPointerMove={onCoopMove}
          onPointerUp={onCoopUp}
          onPointerCancel={() => {
            dragging.current = false;
            scooping.current = false;
          }}
        >
          {offer.phase === "offered" ? (
            <p className="chore__bubble" data-chore="bubble">
              Hungry
            </p>
          ) : null}
          {offer.phase === "offered" ? (
            <button
              type="button"
              className="chore__tool"
              data-chore="scoop"
              aria-label="Scatter feed"
              style={HIT}
              onClick={() => feed()}
            >
              <ScoopArt />
            </button>
          ) : null}
          {offer.phase === "offered" || eggs.length > 0 ? (
            <div
              className={eggs.length > 0 ? "chore__yard chore__yard--eggs" : "chore__yard"}
              data-chore="yard"
              role="group"
              aria-label="Hen yard"
              style={HIT}
            >
              {eggs.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="chore__egg"
                  data-chore-egg={id}
                  aria-label="Gather egg"
                  style={HIT}
                  onClick={(event) => gather(id, event.currentTarget)}
                >
                  <EggArt />
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {banner === null ? null : (
        <p className="chore__banner" role="status" data-chore="banner">
          {banner}
        </p>
      )}
      {floats.map((float) => (
        <span
          key={float.key}
          className="chore__float"
          data-chore="float"
          data-cents={float.cents}
          style={{ left: float.left, top: float.top }}
          onAnimationEnd={() => {
            setFloats((current) => current.filter((item) => item.key !== float.key));
          }}
        >
          {float.label}
        </span>
      ))}
    </div>
  );
}

function bannerFor(offer: ChoreOffer): string | null {
  if ((offer.phase === "offered" && offer.chore === "harvest") || offer.phase === "harvesting") {
    return "Ripe for picking";
  }
  if (offer.phase === "offered" && offer.chore === "feed") {
    return "Hungry hens";
  }
  if (offer.phase === "feeding") {
    return eggsReady(offer) ? "Gather the eggs" : "The hens are scratching";
  }
  return null;
}

function poolOf(offer: ChoreOffer, kind: "plant" | "egg"): { readonly reward: number; readonly count: number } | null {
  if (kind === "plant") {
    if ((offer.phase === "offered" && offer.chore === "harvest") || offer.phase === "harvesting") {
      return { reward: offer.rewardCents, count: offer.plantCount };
    }
    return null;
  }
  if (offer.phase === "feeding" && offer.elapsedMs >= chores.feedBeatMs) {
    return { reward: offer.rewardCents, count: offer.eggCount };
  }
  return null;
}

function plantIds(offer: ChoreOffer): number[] {
  if (offer.phase === "offered" && offer.chore === "harvest") {
    return range(offer.plantCount);
  }
  if (offer.phase === "harvesting") {
    const taken = new Set(offer.picked);
    return range(offer.plantCount).filter((id) => !taken.has(id));
  }
  return [];
}

function eggIds(offer: ChoreOffer): number[] {
  if (offer.phase !== "feeding" || offer.elapsedMs < chores.feedBeatMs) {
    return [];
  }
  const taken = new Set(offer.gathered);
  return range(offer.eggCount).filter((id) => !taken.has(id));
}

function range(count: number): number[] {
  return Array.from({ length: count }, (_, id) => id);
}

function countPrefix(keys: Set<string>, prefix: string): number {
  let count = 0;
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      count += 1;
    }
  }
  return count;
}

function elementAt(event: ReactPointerEvent<HTMLElement>): Element | null {
  if (typeof document !== "undefined" && typeof document.elementFromPoint === "function") {
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    if (hit instanceof Element) {
      return hit;
    }
  }
  return event.target instanceof Element ? event.target : null;
}

function plantFrom(event: ReactPointerEvent<HTMLElement>): { readonly id: number; readonly node: HTMLElement } | null {
  const node = elementAt(event)?.closest("[data-chore-plant]");
  if (!(node instanceof HTMLElement)) {
    return null;
  }
  const id = Number(node.getAttribute("data-chore-plant"));
  if (!Number.isInteger(id)) {
    return null;
  }
  return { id, node };
}

function eggFrom(hit: Element | null): { readonly id: number; readonly node: HTMLElement } | null {
  const node = hit?.closest("[data-chore-egg]");
  if (!(node instanceof HTMLElement)) {
    return null;
  }
  const id = Number(node.getAttribute("data-chore-egg"));
  if (!Number.isInteger(id)) {
    return null;
  }
  return { id, node };
}

function capture(node: HTMLElement, pointerId: number) {
  if (typeof node.setPointerCapture !== "function") {
    return;
  }
  try {
    node.setPointerCapture(pointerId);
  } catch {
    // Some test documents reject capture. The tap path still works.
  }
}

function BasketArt() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7 13h18l-2 13H9z" fill="#d9752b" stroke="#2a1c12" strokeWidth="2" />
      <path d="M11 13c0-5 10-5 10 0" fill="none" stroke="#2a1c12" strokeWidth="2" />
    </svg>
  );
}

function PlantArt({ color }: { readonly color: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="14" r="8" fill={color} stroke="#2a1c12" strokeWidth="2" />
      <path d="M16 22v7" stroke="#2a1c12" strokeWidth="2" />
    </svg>
  );
}

function ScoopArt() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M6 20c6 6 14 6 18 2 2-8-6-14-12-8" fill="#e2b437" stroke="#2a1c12" strokeWidth="2" />
      <path d="M18 14l8-8" stroke="#6b3a2a" strokeWidth="3" />
    </svg>
  );
}

function EggArt() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 4c5.5 0 10 8 10 14a10 10 0 0 1-20 0c0-6 4.5-14 10-14z" fill="#fffdf8" stroke="#2a1c12" strokeWidth="2" />
      <ellipse cx="13" cy="13" rx="2" ry="3" fill="#ffffff" />
    </svg>
  );
}
