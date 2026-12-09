import { useEffect, useRef } from "react";
import { sampleElapsed } from "./elapsed.ts";

export function useGameLoop(onElapsed: (seconds: number) => void): void {
  const onElapsedRef = useRef(onElapsed);

  useEffect(() => {
    onElapsedRef.current = onElapsed;
  });

  useEffect(() => {
    let anchorMs: number | undefined;
    let frame = 0;

    function tick(nowMs: number): void {
      if (import.meta.env.DEV && document.documentElement.dataset.brhCapture === "1") {
        frame = requestAnimationFrame(tick);
        return;
      }
      const sample = sampleElapsed(anchorMs, nowMs, document.visibilityState === "visible");
      anchorMs = sample.anchorMs;
      if (sample.elapsedSeconds > 0) {
        onElapsedRef.current(sample.elapsedSeconds);
      }
      frame = requestAnimationFrame(tick);
    }

    function onVisibility(): void {
      if (document.visibilityState === "hidden") {
        anchorMs = undefined;
      }
    }

    document.addEventListener("visibilitychange", onVisibility);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}
