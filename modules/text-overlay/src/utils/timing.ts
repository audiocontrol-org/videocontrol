/**
 * Timing utilities for converting between timecodes and frame numbers
 */

/** Whether a time written as text is a bare frame number, such as "120". */
export function isFrameNumber(text: string): boolean {
  return /^\d+$/.test(text.trim());
}

/**
 * Explain why an unquoted decimal is not accepted as a time. Unquoted numbers
 * are frame numbers, so 2.5 would otherwise silently become frame 3.
 */
export function unquotedDecimalMessage(written: string): string {
  if (written.startsWith("-")) {
    return `Invalid timecode ${written}: a time cannot be negative`;
  }
  const example = /^\d+\.\d+$/.test(written)
    ? `: "${written}"`
    : ', such as "45.250"';
  return `Invalid timecode ${written}: an unquoted number is a frame number and must be whole. For seconds, use a quoted decimal${example}`;
}

/** The ways to write a time, for people */
const SECONDS_FORMATS = "MM:SS.mmm, SS.mmm";
export const TIMECODE_FORMATS = `${SECONDS_FORMATS}, or a frame number`;
const DURATION_FORMATS = `${SECONDS_FORMATS}, or a number of seconds`;

/** Refuse a number of frames that is infinite or too large to be exact. */
function requireCountable(frames: number, label: string): number {
  if (!Number.isSafeInteger(frames)) {
    throw new Error(
      `${label}: the number of frames must be finite, and at most ${Number.MAX_SAFE_INTEGER}`
    );
  }
  return frames;
}

/** Convert seconds to a number of frames. The label starts any error. */
export function secondsToFrames(
  seconds: number,
  fps: number,
  label: string
): number {
  return requireCountable(Math.round(seconds * fps), label);
}

/** Read "MM:SS.mmm" or "SS.mmm" as seconds. The label starts any error. */
function parseSeconds(text: string, label: string, expected: string): number {
  const trimmed = text.trim();
  if (/^-[\d.]/.test(trimmed)) {
    throw new Error(`${label}: a time cannot be negative`);
  }
  const match = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(trimmed);
  if (!match) {
    throw new Error(`${label}: expected ${expected}`);
  }
  const [, minutes, secondsText] = match;
  const seconds = parseFloat(secondsText);
  if (minutes === undefined) {
    return seconds;
  }
  if (seconds >= 60) {
    throw new Error(`${label}: seconds after a colon must be below 60`);
  }
  return parseInt(minutes, 10) * 60 + seconds;
}

/**
 * Parse a timecode into a frame number
 * Supported formats:
 * - "MM:SS.mmm" (e.g., "1:30.500")
 * - "SS.mmm" (e.g., "45.250")
 * - Whole frame numbers, as a number or a string (e.g., 120 or "120")
 */
export function parseTimecode(timecode: string | number, fps: number): number {
  if (typeof timecode === "number") {
    if (!Number.isInteger(timecode) || timecode < 0) {
      throw new Error(unquotedDecimalMessage(String(timecode)));
    }
    return requireCountable(timecode, `Invalid timecode ${timecode}`);
  }

  const label = `Invalid timecode "${timecode}"`;
  if (isFrameNumber(timecode)) {
    return requireCountable(parseInt(timecode, 10), label);
  }
  return secondsToFrames(
    parseSeconds(timecode, label, TIMECODE_FORMATS),
    fps,
    label
  );
}

/**
 * Parse a project duration into a number of frames. Unlike a timecode, a
 * number is seconds, and may be a decimal. A whole number written as text is
 * rejected, because as a timecode it would mean frames.
 */
export function parseDuration(duration: string | number, fps: number): number {
  const label = `Invalid duration ${typeof duration === "string" ? `"${duration}"` : duration}`;

  if (typeof duration === "string" && isFrameNumber(duration)) {
    const seconds = parseInt(duration, 10);
    const timecode = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    throw new Error(
      `${label}: for seconds, write ${seconds} without quotes, or "${timecode}"`
    );
  }

  const seconds =
    typeof duration === "string"
      ? parseSeconds(duration, label, DURATION_FORMATS)
      : duration;
  if (seconds < 0) {
    throw new Error(`${label}: a duration cannot be negative`);
  }
  const frames = secondsToFrames(seconds, fps, label);
  if (frames === 0) {
    throw new Error(`${label}: a duration must be at least one frame`);
  }
  return frames;
}
