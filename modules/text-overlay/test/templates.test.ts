import { expect, it } from "vitest";
import { describeTemplates } from "@/cli/commands/templates";

/** The lines about one template, up to the next one. */
function linesAbout(type: string): string[] {
  const lines = describeTemplates().map((line) => line.trim());
  const start = lines.indexOf(`📦 ${type}`);
  const length = lines.slice(start).indexOf("Properties:") + 1;
  const properties = lines.slice(start + length);
  return properties.slice(0, properties.indexOf(""));
}

it("gives the defaults that a template really uses", () => {
  const presets =
    "bottom-left, bottom-center, bottom-right, top-left, top-center, top-right, center";
  expect(linesAbout("lower-third")).toEqual(
    expect.arrayContaining([
      `• position: ${presets}, or [x, y] in pixels (default: bottom-left)`,
      "• fontSize: Font size in pixels (default: 32)",
      "• backgroundColor: Background color (default: theme.secondary)",
      "• transition: Entry and exit animation (default: slide-up/slide-down, or fade/fade with sections)",
    ])
  );
});

it("gives the defaults and requirements of the project format", () => {
  expect(linesAbout("code")).toContain(
    "• syntax: Language for highlighting (default: typescript)"
  );
  expect(linesAbout("callout")).toContain(
    "• arrow: true or false, to show an arrow (default: false)"
  );
  expect(linesAbout("parameter")).toContain("• label (required): Parameter name");
});

it("lists the text color only for templates that use it", () => {
  const color = "• color: Text color (default: theme.text)";
  for (const type of ["title", "lower-third", "callout", "parameter"]) {
    expect(linesAbout(type), type).toContain(color);
  }
  expect(linesAbout("code").join("\n")).not.toContain("color:");
});
