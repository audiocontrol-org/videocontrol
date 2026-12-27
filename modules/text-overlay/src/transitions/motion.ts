import { Easing } from "remotion";
import type { TransitionType } from "@/parser/schema";
import { phaseProgress } from "@/transitions/progress";

/** What a transition does to an element on one frame. */
export interface Motion {
  opacity: number;
  /** Distance from the element's place, in pixels */
  x: number;
  y: number;
}

const AT_REST: Motion = { opacity: 1, x: 0, y: 0 };
const ABSENT: Motion = { ...AT_REST, opacity: 0 };

const SLIDE_DISTANCE = 100;

/** The way each slide moves, both when it enters and when it leaves. */
const SLIDE_DIRECTIONS: Partial<
  Record<TransitionType, { x: number; y: number }>
> = {
  "slide-up": { x: 0, y: -1 },
  "slide-down": { x: 0, y: 1 },
  "slide-left": { x: -1, y: 0 },
  "slide-right": { x: 1, y: 0 },
};

function slideBy(type: TransitionType, distance: number): Motion {
  const direction = SLIDE_DIRECTIONS[type];
  return direction
    ? { opacity: 1, x: direction.x * distance, y: direction.y * distance }
    : AT_REST;
}

/**
 * How an element that enters at startFrame looks. It is invisible before that.
 * "cut" and "typewriter" do not move or fade the element.
 */
export function getEntryMotion(
  type: TransitionType,
  frame: number,
  startFrame: number,
  length: number
): Motion {
  if (frame < startFrame) {
    return ABSENT;
  }
  if (type === "fade") {
    return { ...AT_REST, opacity: phaseProgress(frame, startFrame, length) };
  }
  const slowing = Easing.out(Easing.cubic);
  const left = 1 - phaseProgress(frame, startFrame, length, slowing);
  return slideBy(type, -SLIDE_DISTANCE * left);
}

/** How an element that leaves looks. It is invisible from endFrame on. */
export function getExitMotion(
  type: TransitionType,
  frame: number,
  endFrame: number,
  length: number
): Motion {
  if (frame >= endFrame) {
    return ABSENT;
  }
  const startFrame = endFrame - length;
  if (type === "fade") {
    const opacity = 1 - phaseProgress(frame, startFrame, length);
    return { ...AT_REST, opacity };
  }
  const quickening = Easing.in(Easing.cubic);
  const progress = phaseProgress(frame, startFrame, length, quickening);
  return slideBy(type, SLIDE_DISTANCE * progress);
}

/** Two motions at once, as when a short overlay leaves while it enters. */
export function combineMotions(first: Motion, second: Motion): Motion {
  return {
    opacity: first.opacity * second.opacity,
    x: first.x + second.x,
    y: first.y + second.y,
  };
}
