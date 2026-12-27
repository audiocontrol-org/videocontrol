import { config } from "@remotion/eslint-config-flat";

export default [
  ...config,
  {
    // The rule is about CSS transitions in a video. The parser has a setting of
    // that name, and the editor is a web page, so neither has any such animation.
    files: ["src/parser/**", "src/editor/**"],
    rules: { "@remotion/non-pure-animation": "off" },
  },
];
