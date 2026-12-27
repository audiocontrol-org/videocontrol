/**
 * Timing utilities for converting between timecodes and frame numbers
 */

/**
 * Explain why an unquoted decimal is not accepted as a time. Unquoted numbers
 * are frame numbers, so 2.5 would otherwise silently become frame 3.
 */
export function unquotedDecimalMessage(written: string): string {
  const example = /^\d+\.\d+$/.test(written) ? written : "45.250";
  return `Invalid timecode ${written}: an unquoted number is a frame number and must be whole. For seconds, use a quoted decimal: "${example}"`;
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
    if (Number.isFinite(timecode) && !Number.isInteger(timecode)) {
      throw new Error(unquotedDecimalMessage(String(timecode)));
    }
    if (!Number.isInteger(timecode) || timecode < 0) {
      throw new Error(
        `Invalid timecode ${timecode}: a frame number must be a whole number, 0 or greater`
      );
    }
    return timecode;
  }

  const trimmed = timecode.trim();

  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }

  const match = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(trimmed);
  if (!match) {
    throw new Error(
      `Invalid timecode "${timecode}": expected MM:SS.mmm, SS.mmm, or a frame number`
    );
  }

  const [, minutes = "0", seconds] = match;
  return Math.round((parseInt(minutes, 10) * 60 + parseFloat(seconds)) * fps);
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
