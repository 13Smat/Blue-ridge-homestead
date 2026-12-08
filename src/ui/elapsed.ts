export type ElapsedSample = { readonly anchorMs: number | undefined; readonly elapsedSeconds: number };

export function sampleElapsed(anchorMs: number | undefined, nowMs: number, visible: boolean): ElapsedSample {
  if (!visible || !Number.isFinite(nowMs)) {
    return { anchorMs: undefined, elapsedSeconds: 0 };
  }
  if (anchorMs === undefined || nowMs < anchorMs) {
    return { anchorMs: nowMs, elapsedSeconds: 0 };
  }
  return { anchorMs: nowMs, elapsedSeconds: (nowMs - anchorMs) / 1000 };
}
