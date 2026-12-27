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
    return timecode;
  }

  if (isFrameNumber(timecode)) {
    return parseInt(timecode, 10);
  }

  const seconds = parseSeconds(
    timecode,
    `Invalid timecode "${timecode}"`,
    "MM:SS.mmm, SS.mmm, or a frame number"
  );
  return Math.round(seconds * fps);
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
      ? parseSeconds(duration, label, "MM:SS.mmm, SS.mmm, or a number of seconds")
      : duration;
  if (seconds < 0) {
    throw new Error(`${label}: a duration cannot be negative`);
  }
  const frames = secondsToFrames(seconds, fps);
  if (!Number.isFinite(frames)) {
    throw new Error(`${label}: a duration must be a finite number of seconds`);
  }
  if (frames === 0) {
    throw new Error(`${label}: a duration must be at least one frame`);
  }
  return frames;
}

/**
 * Convert frame number to timecode string (MM:SS.mmm)
 */
export function framesToTimecode(frames: number, fps: number): string {
  const totalSeconds = frames / fps;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formatted = seconds.toFixed(3).padStart(6, "0");
  return `${minutes}:${formatted}`;
}

/**
 * Convert seconds to frame count
 */
export function secondsToFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

/**
 * Convert frames to seconds
 */
export function framesToSeconds(frames: number, fps: number): number {
  return frames / fps;
}

/**
 * Calculate total duration from an array of items with outFrame properties
 */
export function calculateDurationFromOverlays(
  overlays: Array<{ outFrame: number }>
): number {
  if (overlays.length === 0) {
    return 0;
  }
  return Math.max(...overlays.map((o) => o.outFrame));
}
