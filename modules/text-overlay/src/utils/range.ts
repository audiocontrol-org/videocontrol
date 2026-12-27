import { parseTimecode } from "@/utils/timing";

export interface FrameRange {
  startFrame: number;
  endFrame: number;
}

/**
 * Parse a "start-end" range into inclusive frame numbers, with
 * 0 <= startFrame <= endFrame < durationInFrames.
 *
 * Each side is read by parseTimecode. An end given as a frame number is the
 * last frame of the range. An end given as a time is the moment the range
 * stops, so its last frame is the one before that moment.
 */
export function parseRange(
  range: string,
  fps: number,
  durationInFrames: number
): FrameRange {
  const fail = (reason: string): never => {
    throw new Error(`Invalid range "${range}": ${reason}`);
  };

  const toFrame = (value: string): number => {
    try {
      return parseTimecode(value, fps);
    } catch (err) {
      return fail(err instanceof Error ? err.message : String(err));
    }
  };

  const parts = range.split("-");
  if (parts.length !== 2 || parts.some((part) => part.trim() === "")) {
    return fail('expected start-end, such as "45-49" or "0:45-1:00"');
  }

  const [start, end] = parts;
  const endIsFrameNumber = /^\d+$/.test(end.trim());
  const startFrame = toFrame(start);
  const endFrame = endIsFrameNumber ? toFrame(end) : toFrame(end) - 1;

  if (endFrame < startFrame) {
    return fail("the end must come after the start");
  }
  if (endFrame >= durationInFrames) {
    return fail(
      `it ends at frame ${endFrame}, but the project's last frame is ${durationInFrames - 1}`
    );
  }

  return { startFrame, endFrame };
}
