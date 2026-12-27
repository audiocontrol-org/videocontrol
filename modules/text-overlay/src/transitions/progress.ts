import { interpolate } from "remotion";

/**
 * How much of a phase has passed: 0 before its start, 1 from its end on. A
 * phase without a length passes at once.
 */
export function phaseProgress(
  frame: number,
  startFrame: number,
  length: number,
  easing?: (progress: number) => number
): number {
  if (frame < startFrame) return 0;
  if (frame >= startFrame + length) return 1;
  return interpolate(frame, [startFrame, startFrame + length], [0, 1], {
    easing,
  });
}
