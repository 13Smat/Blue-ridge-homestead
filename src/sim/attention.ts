export function quietElapsed(elapsedMs: number, gapMs: number, quietMs: number): number {
  if (gapMs - elapsedMs >= quietMs) {
    return elapsedMs;
  }
  return Math.max(0, gapMs - quietMs);
}
