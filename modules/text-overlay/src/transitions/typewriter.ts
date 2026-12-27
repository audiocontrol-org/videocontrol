import type { TransitionType } from "@/parser/schema";

const CHARS_PER_SECOND = 20;

interface TypingConfig {
  text: string;
  transitionIn: TransitionType;
  frame: number;
  startFrame: number;
  fps: number;
}

/**
 * The part of a text that is there on a frame. The typewriter transition adds
 * its characters one by one; with any other, all of the text is there.
 */
export function getTypedText({
  text,
  transitionIn,
  frame,
  startFrame,
  fps,
}: TypingConfig): string {
  if (transitionIn !== "typewriter") return text;

  const framesPerChar = fps / CHARS_PER_SECOND;
  const typed = Math.floor((frame - startFrame) / framesPerChar);
  return text.slice(0, Math.max(0, typed));
}
