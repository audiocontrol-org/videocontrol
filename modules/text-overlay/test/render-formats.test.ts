import { expect, it } from "vitest";
import { formatArguments } from "@/render-formats";

// Each of these keeps the transparent background
it("passes Remotion the options of each format", () => {
  expect(formatArguments("prores").join(" ")).toBe(
    "--codec prores --prores-profile 4444 --pixel-format yuva444p10le"
  );
  expect(formatArguments("webm").join(" ")).toBe(
    "--codec vp9 --pixel-format yuva420p"
  );
  expect(formatArguments("png-sequence").join(" ")).toBe(
    "--image-format png --sequence"
  );
});
