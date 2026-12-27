import {
  probeVideo,
  readSize,
  runMediaTool,
} from "../../../../test/media/ffmpeg";

export { countFrames } from "../../../../test/media/ffmpeg";

export interface RgbaFrame {
  width: number;
  height: number;
  data: Buffer;
}

export interface Pixel {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

/** Part of a frame, in pixels. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Name the codec, such as "prores" or "vp9". */
export function readCodec(file: string): string {
  return probeVideo(file, "codec_name");
}

/** Name the profile, such as "4444". Codecs number their profiles differently. */
export function readProfile(file: string): string {
  return probeVideo(file, "profile");
}

/** Decode one frame of a video or image, from 0, to RGBA with straight alpha. */
export function readRgba(file: string, frame: number): RgbaFrame {
  const { width, height } = readSize(file);
  // ffmpeg's own VP9 decoder, the default, leaves out the transparency
  const decoder = readCodec(file) === "vp9" ? ["-c:v", "libvpx-vp9"] : [];
  const data = runMediaTool("ffmpeg", [
    ...decoder,
    "-i",
    file,
    "-vf",
    `select=eq(n\\,${frame})`,
    "-frames:v",
    "1",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-",
  ]);
  if (data.length !== width * height * 4) {
    throw new Error(`${file} has no frame ${frame}`);
  }
  return { width, height, data };
}

export function pixelAt(frame: RgbaFrame, x: number, y: number): Pixel {
  const offset = (y * frame.width + x) * 4;
  const [red, green, blue, alpha] = frame.data.subarray(offset, offset + 4);
  return { red, green, blue, alpha };
}

export function countPixels(
  frame: RgbaFrame,
  matches: (pixel: Pixel, x: number, y: number) => boolean,
  region: Region = { x: 0, y: 0, width: frame.width, height: frame.height }
): number {
  let count = 0;
  for (let y = region.y; y < region.y + region.height; y++) {
    for (let x = region.x; x < region.x + region.width; x++) {
      if (matches(pixelAt(frame, x, y), x, y)) {
        count++;
      }
    }
  }
  return count;
}
