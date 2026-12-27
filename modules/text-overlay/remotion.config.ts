// See all configuration options: https://remotion.dev/docs/config
// Each option also is available as a CLI flag: https://remotion.dev/docs/cli

// Note: When using the Node.JS APIs, the config file doesn't apply. Instead, pass options directly to the APIs
// All configuration options: https://remotion.dev/docs/config

import { Config } from "@remotion/cli/config";
import { parseArgs } from "node:util";
import TsconfigPathsPlugin from "tsconfig-paths-webpack-plugin";
import { DEFAULT_FORMAT, IMAGE_FORMAT, RENDER_FORMATS } from "@/render-formats";

// What Remotion Studio renders. The CLI passes the options of its own format.
const format = RENDER_FORMATS[DEFAULT_FORMAT];

Config.setVideoImageFormat(IMAGE_FORMAT);
Config.setPixelFormat(format.pixelFormat);
Config.setCodec(format.codec);
// ProRes needs this profile for transparency, also in Remotion Studio. Remotion
// refuses a ProRes profile with any other codec, such as WebM's.
const { codec } = parseArgs({
  options: { codec: { type: "string" } },
  strict: false,
}).values;
if (codec === undefined || codec === format.codec) {
  Config.setProResProfile(format.proResProfile);
}
// Overlays have no audio
Config.setMuted(true);

// Webpack finds "@/" imports through the paths in tsconfig.json
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    plugins: [...(config.resolve?.plugins ?? []), new TsconfigPathsPlugin()],
  },
}));
