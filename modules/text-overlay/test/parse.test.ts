import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLE_PROJECT } from "@/cli/commands/init";
import { useEditorStore } from "@/editor/stores/editorStore";
import { parseProject } from "@/parser/parse";
import { parseRange } from "@/utils/range";
import { parseTimecode } from "@/utils/timing";

const FPS = 30;
const moduleRoot = path.resolve(__dirname, "..");

function readModuleFile(name: string): string {
  return fs.readFileSync(path.join(moduleRoot, name), "utf-8");
}

/** A 30 fps project with one overlay, `intro`, and optional extra lines. */
function projectYaml({
  duration,
  start = "0",
  end = "90",
  overlayLines = [],
}: {
  duration?: string;
  start?: string;
  end?: string;
  overlayLines?: string[];
} = {}): string {
  return [
    "project:",
    "  name: Test",
    ...(duration === undefined ? [] : [`  duration: ${duration}`]),
    "overlays:",
    "  - id: intro",
    "    type: title",
    "    title: Hello",
    `    in: ${start}`,
    `    out: ${end}`,
    ...overlayLines.map((line) => `    ${line}`),
  ].join("\n");
}

describe("project format", () => {
  it.each([
    ["the top level", `${projectYaml()}\nmisspelled: 1`, "top level"],
    [
      "project",
      projectYaml().replace("  name: Test", "  name: Test\n  misspelled: 1"),
      "project",
    ],
    ["defaults", `${projectYaml()}\ndefaults:\n  misspelled: 1`, "defaults"],
    ["theme", `${projectYaml()}\ntheme:\n  misspelled: 1`, "theme"],
    [
      "an overlay",
      projectYaml({ overlayLines: ["misspelled: 1"] }),
      "Overlay intro",
    ],
    [
      "a section",
      projectYaml({
        overlayLines: ["sections:", "  - text: One", "    misspelled: 1"],
      }),
      "Overlay intro, section 1",
    ],
    [
      "a transition",
      projectYaml({ overlayLines: ["transition:", "  misspelled: 1"] }),
      "Overlay intro, transition",
    ],
  ])("rejects an unknown key and names it: %s", (_where, yaml, place) => {
    expect(() => parseProject(yaml)).toThrow(`${place}: Unknown key "misspelled"`);
  });

  it("numbers an overlay that has no id", () => {
    const yaml = projectYaml({ overlayLines: ["text: 1"] }).replace(
      "- id: intro\n    type",
      "- type"
    );
    expect(() => parseProject(yaml)).toThrow('Overlay #1: Unknown key "text"');
  });

  it("accepts any CSS property under style", () => {
    const parsed = parseProject(
      projectYaml({
        overlayLines: ["style:", "  mixBlendMode: screen", "  zIndex: 4"],
      })
    );
    expect(parsed.overlays[0].style).toEqual({
      mixBlendMode: "screen",
      zIndex: 4,
    });
  });

  it("describes a bad position as a position, not a timecode", () => {
    const yaml = projectYaml({ overlayLines: ["position: middle"] });
    expect(() => parseProject(yaml)).toThrow(
      /Overlay intro, position: Expected .*bottom-left.*\[x, y\]/
    );
  });
});

describe("project duration", () => {
  it("rejects an overlay that ends after an explicit duration", () => {
    const parse = () =>
      parseProject(projectYaml({ duration: '"0:05"', end: "180" }));
    expect(parse).toThrow("Overlay intro");
    expect(parse).toThrow("ends at frame 180");
    expect(parse).toThrow("duration of 150 frames");
  });

  it("rejects a section that ends after an explicit duration", () => {
    const parse = () =>
      parseProject(
        projectYaml({
          duration: '"0:05"',
          overlayLines: ["sections:", "  - text: One", "    out: 180"],
        })
      );
    expect(parse).toThrow("Overlay intro, section 1");
    expect(parse).toThrow("ends at frame 180");
    expect(parse).toThrow("duration of 150 frames");
  });

  it("accepts an overlay ending exactly at the duration", () => {
    const parsed = parseProject(projectYaml({ duration: '"0:05"', end: "150" }));
    expect(parsed.project.durationInFrames).toBe(150);
  });

  it("keeps an explicit duration longer than the last overlay", () => {
    const parsed = parseProject(projectYaml({ duration: '"0:10"' }));
    expect(parsed.project.durationInFrames).toBe(300);
  });

  it("reads an unquoted whole number as frames, like every other time", () => {
    const parsed = parseProject(projectYaml({ duration: "150" }));
    expect(parsed.project.durationInFrames).toBe(150);
  });
});

describe("shipped projects", () => {
  it("docs/sample.yaml keeps its text", () => {
    const { overlays } = parseProject(readModuleFile("docs/sample.yaml"));
    const titleOf = (type: string) =>
      overlays.find((overlay) => overlay.type === type)?.title;
    expect(titleOf("title")).toBe("Understanding Compression");
    expect(titleOf("callout")).toBe("Threshold: −18 dB");
    expect(titleOf("code")).toMatch(/^compressor\.set_threshold/);
  });

  it("SAMPLE_PROJECT and every complete project example in the README parse", () => {
    const examples = [...readModuleFile("README.md").matchAll(/```yaml\n([\s\S]*?)```/g)]
      .map((match) => match[1])
      .filter((yaml) => /^project:/m.test(yaml));
    expect(examples.length).toBeGreaterThan(0);
    for (const yaml of [SAMPLE_PROJECT, ...examples]) {
      expect(parseProject(yaml).overlays.length).toBeGreaterThan(0);
    }
  });

  it("the editor's default project parses", () => {
    const { yamlContent } = useEditorStore.getState();
    expect(parseProject(yamlContent).project.name).toBe("Demo Project");
  });
});

describe("parseTimecode", () => {
  it.each([
    "1.0junk",
    "0:05x",
    "0x10",
    "1e2",
    "-3",
    "1:2:3",
    "",
    "Infinity",
    2.5,
    -3,
    Infinity,
    NaN,
  ])("rejects malformed values: %j", (value) => {
    expect(() => parseTimecode(value, FPS)).toThrow("Invalid timecode");
  });

  it("explains how to write fractional seconds", () => {
    expect(() => parseTimecode(2.5, FPS)).toThrow('"2.5"');
  });

  it.each([
    ["0:50", 1500],
    ["1:30.500", 2715],
    ["45.250", 1358],
    ["120", 120],
    [120, 120],
    [0, 0],
  ])("accepts %j", (value, frames) => {
    expect(parseTimecode(value, FPS)).toBe(frames);
  });
});

describe("unquoted times in YAML", () => {
  it("reads minutes and seconds the same as when quoted", () => {
    const parsed = parseProject(projectYaml({ start: "0:50", end: "1:30.500" }));
    expect(parsed.overlays[0]).toMatchObject({ inFrame: 1500, outFrame: 2715 });
  });

  // YAML reads 45.0 as the number 45, which would otherwise mean frame 45.
  it.each(["45.250", "45.0", "5.", "1e2"])(
    "rejects the decimal %s and says to quote it",
    (value) => {
      const parse = () => parseProject(projectYaml({ end: value }));
      expect(parse).toThrow("Overlay intro, out: Invalid timecode");
      expect(parse).toThrow("use a quoted decimal");
    }
  );

  it("checks sections and the project duration too", () => {
    const section = projectYaml({
      overlayLines: ["sections:", "  - text: One", "    in: 1.0"],
    });
    expect(() => parseProject(section)).toThrow(
      "Overlay intro, section 1, in: Invalid timecode 1.0"
    );
    expect(() => parseProject(projectYaml({ duration: "10.0" }))).toThrow(
      "project, duration: Invalid timecode 10.0"
    );
  });

  it("still accepts unquoted decimals that are not times", () => {
    const yaml = projectYaml({
      overlayLines: ["fontSize: 48.0", "transition:", "  duration: 1.0"],
    });
    expect(parseProject(yaml).overlays[0]).toMatchObject({
      fontSize: 48,
      transitionInFrames: 30,
    });
  });
});

describe("parseRange", () => {
  const range = (text: string) => parseRange(text, FPS, 1500);

  it.each([
    ["45-49", 45, 49],
    ["45-45", 45, 45],
    ["0-1499", 0, 1499],
    ["0:40-0:50", 1200, 1499],
    ["45.5-46.5", 1365, 1394],
    ["45-0:02", 45, 59],
    ["0:01-45", 30, 45],
  ])("%s gives %i to %i", (text, startFrame, endFrame) => {
    expect(range(text)).toEqual({ startFrame, endFrame });
  });

  it.each([
    "0-1500",
    "0:40-0:51",
    "1500-1500",
    "10-5",
    "0:05-0:05",
    "5-",
    "-5",
    "5",
    "1-2-3",
    "",
    "abc",
    "1.0junk-2.0",
  ])("rejects %j", (text) => {
    expect(() => range(text)).toThrow(`Invalid range "${text}"`);
  });
});
