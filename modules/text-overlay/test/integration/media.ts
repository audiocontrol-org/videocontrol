import { spawnSync } from "node:child_process";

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

function run(tool: "ffmpeg" | "ffprobe", args: string[]): Buffer {
  const result = spawnSync(tool, ["-v", "error", ...args], {
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error) {
    throw new Error(
      "code" in result.error && result.error.code === "ENOENT"
        ? `${tool} is not installed. The render tests need ffmpeg and ffprobe to read videos. Install both with "brew install ffmpeg" on macOS or "sudo apt-get install ffmpeg" on Debian and Ubuntu.`
        : `${tool} failed: ${result.error.message}`
    );
  }
  if (result.status !== 0) {
    throw new Error(`${tool} failed: ${result.stderr.toString()}`);
  }
  return result.stdout;
}

/** Ask ffprobe about the first video stream, as "value,value". */
function probeText(
  file: string,
  entries: string,
  options: string[] = []
): string {
  return run("ffprobe", [
    ...options,
    "-select_streams",
    "v:0",
    "-show_entries",
    `stream=${entries}`,
    "-of",
    "csv=p=0",
    file,
  ])
    .toString()
    .trim();
}

function probe(file: string, entries: string, options: string[] = []): number[] {
  const output = probeText(file, entries, options);
  const values = output.split(",").map(Number);
  if (!values.every((value) => Number.isInteger(value) && value > 0)) {
    throw new Error(`ffprobe could not read ${entries} of ${file}: ${output}`);
  }
  return values;
}

/** Name the codec, such as "prores" or "vp9". */
export function readCodec(file: string): string {
  return probeText(file, "codec_name");
}

/** Name the profile, such as "4444". Codecs number their profiles differently. */
export function readProfile(file: string): string {
  return probeText(file, "profile");
}

/** Count the frames by decoding them, not by trusting the header. */
export function countFrames(file: string): number {
  return probe(file, "nb_read_frames", ["-count_frames"])[0];
}

/** Decode one frame, counted from 0, to RGBA with straight alpha. */
export function readRgba(file: string, frame: number): RgbaFrame {
  const [width, height] = probe(file, "width,height");
  // ffmpeg's own VP9 decoder, the default, leaves out the transparency
  const decoder = readCodec(file) === "vp9" ? ["-c:v", "libvpx-vp9"] : [];
  const data = run("ffmpeg", [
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
  matches: (pixel: Pixel) => boolean
): number {
  let count = 0;
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      if (matches(pixelAt(frame, x, y))) {
        count++;
      }
    }
  }
  return count;
}
