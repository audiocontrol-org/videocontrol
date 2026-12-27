/** How Remotion writes one output format. The names are its own option names. */
interface RenderFormat {
  codec?: "prores" | "vp9";
  proResProfile?: "4444";
  pixelFormat?: "yuva444p10le" | "yuva420p";
  /** Write one image per frame instead of a video */
  sequence?: true;
}

/** The output formats. Each keeps the transparent background. */
export const RENDER_FORMATS = {
  prores: {
    codec: "prores",
    proResProfile: "4444",
    pixelFormat: "yuva444p10le",
  },
  "png-sequence": { sequence: true },
  webm: { codec: "vp9", pixelFormat: "yuva420p" },
} satisfies Record<string, RenderFormat>;

export type RenderFormatName = keyof typeof RENDER_FORMATS;

export const DEFAULT_FORMAT = "prores" satisfies RenderFormatName;

/** Where a render goes when no path is given. It suits the default format. */
export const DEFAULT_OUTPUT = "output.mov";

/**
 * The format of the images that Remotion draws, for a sequence and for the
 * frames of a video. JPEG, its own default, has no transparency.
 */
export const IMAGE_FORMAT = "png";

/** The options of `remotion render` that select a format. */
export function formatArguments(name: RenderFormatName): string[] {
  const { codec, proResProfile, pixelFormat, sequence }: RenderFormat =
    RENDER_FORMATS[name];
  return [
    ...(codec ? ["--codec", codec] : []),
    ...(proResProfile ? ["--prores-profile", proResProfile] : []),
    ...(pixelFormat ? ["--pixel-format", pixelFormat] : []),
    ...(sequence ? ["--image-format", IMAGE_FORMAT, "--sequence"] : []),
  ];
}
