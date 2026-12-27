import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLE_PROJECT } from "@/sample-project";
import { useEditorStore } from "@/editor/stores/editorStore";
import { ParseError, parseProject } from "@/parser/parse";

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

  it("rejects a callout with a named position, at its place", () => {
    const callout = (position: string) =>
      projectYaml({ overlayLines: [`position: ${position}`] }).replace(
        "type: title",
        "type: callout"
      );
    expect(() => parseProject(callout("center"))).toThrow(
      expect.objectContaining({
        issues: [
          {
            message:
              "Overlay intro, position: Expected [x, y] in pixels. A callout cannot have a named position",
            path: ["overlays", 0, "position"],
          },
        ],
      })
    );
    expect(parseProject(callout("[5, 6]")).overlays[0].position).toEqual([5, 6]);
  });

  it("describes a bad position as a position, not a timecode", () => {
    const yaml = projectYaml({ overlayLines: ["position: middle"] });
    expect(() => parseProject(yaml)).toThrow(
      /Overlay intro, position: Expected .*bottom-left.*\[x, y\]/
    );
  });
});

describe("numbers that cannot be drawn", () => {
  const withSetting = (setting: string) =>
    projectYaml().replace("  name: Test", `  name: Test\n  ${setting}`);

  it.each(["0", "-30", ".inf", ".nan"])("rejects the framerate %s", (value) => {
    expect(() => parseProject(withSetting(`framerate: ${value}`))).toThrow(
      "project, framerate: Expected"
    );
  });

  it.each(["29.97", "23.976", "60"])("accepts the framerate %s", (value) => {
    const parsed = parseProject(withSetting(`framerate: ${value}`));
    expect(parsed.project.fps).toBe(Number(value));
  });

  it.each(["0", "-1080", "1080.5", ".inf", ".nan"])(
    "rejects %s as a width or height",
    (value) => {
      expect(() =>
        parseProject(withSetting(`resolution: [${value}, 1080]`))
      ).toThrow("project, resolution, 0: Expected");
      expect(() =>
        parseProject(withSetting(`resolution: [1920, ${value}]`))
      ).toThrow("project, resolution, 1: Expected");
    }
  );

  it.each(["-0.5", ".inf", ".nan"])(
    "rejects the transition duration %s",
    (value) => {
      const transition = ["transition:", `  duration: ${value}`];
      expect(() =>
        parseProject(projectYaml({ overlayLines: transition }))
      ).toThrow("Overlay intro, transition, duration: Expected");
      const defaults = ["defaults:", ...transition.map((line) => `  ${line}`)];
      expect(() =>
        parseProject([projectYaml(), ...defaults].join("\n"))
      ).toThrow("defaults, transition, duration: Expected");
    }
  );

  it("accepts a transition that takes no time", () => {
    const yaml = projectYaml({ overlayLines: ["transition:", "  duration: 0"] });
    expect(parseProject(yaml).overlays[0].transitionInFrames).toBe(0);
  });
});

describe("numbers of frames that cannot be counted", () => {
  const HUGE = "9".repeat(400);

  it.each([
    ["a frame number", { end: HUGE }, "Overlay intro, out: Invalid timecode"],
    ["a quoted frame number", { end: `"${HUGE}"` }, "Overlay intro, out: Invalid timecode"],
    ["a time", { end: `"${HUGE}:00"` }, "Overlay intro, out: Invalid timecode"],
    ["a duration", { duration: HUGE }, "project, duration: Invalid duration"],
  ])("are rejected in %s", (_case, times, message) => {
    expect(() => parseProject(projectYaml(times))).toThrow(message);
  });

  it.each([
    ["its times", '"0:05"', "Overlay intro, out: Invalid timecode"],
    ["its transition", "90", "Overlay intro, transition, duration: Invalid"],
  ])("are rejected when the framerate makes them from %s", (_case, end, message) => {
    const yaml = projectYaml({ end }).replace(
      "  name: Test",
      "  name: Test\n  framerate: 1.0e+308"
    );
    expect(() => parseProject(yaml)).toThrow(message);
  });
});

describe("code settings", () => {
  const codeYaml = (...settings: string[]) =>
    projectYaml({ overlayLines: settings }).replace("type: title", "type: code");

  it("rejects every name that Shiki does not know, at its place", () => {
    const parse = () =>
      parseProject(codeYaml("syntax: not-a-language", "theme: not-a-theme"));
    expect(parse).toThrow(ParseError);
    expect(parse).toThrow(
      expect.objectContaining({
        issues: [
          {
            message:
              'Overlay intro, syntax: Shiki has no language "not-a-language"',
            path: ["overlays", 0, "syntax"],
          },
          {
            message: 'Overlay intro, theme: Shiki has no theme "not-a-theme"',
            path: ["overlays", 0, "theme"],
          },
        ],
      })
    );
  });

  it("accepts names that Shiki knows, and none at all", () => {
    expect(() => parseProject(codeYaml())).not.toThrow();
    expect(() =>
      parseProject(codeYaml("syntax: rust", "theme: nord"))
    ).not.toThrow();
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

  it.each([
    ["10", 300],
    ["3.5", 105],
    ["10.0", 300],
    ['"3.5"', 105],
    ["0:10", 300],
  ])("reads the duration %s as seconds", (duration, frames) => {
    const parsed = parseProject(projectYaml({ duration }));
    expect(parsed.project.durationInFrames).toBe(frames);
  });

  it.each(["0", "-2.5", ".inf", '"0:00"', "0.001"])(
    "rejects the duration %s",
    (duration) => {
      expect(() => parseProject(projectYaml({ duration }))).toThrow(
        "project, duration: Invalid duration"
      );
    }
  );

  it("explains the choice for a quoted whole number", () => {
    const parse = () => parseProject(projectYaml({ duration: '"10"' }));
    expect(parse).toThrow('project, duration: Invalid duration "10"');
    expect(parse).toThrow("10 without quotes");
    expect(parse).toThrow('"0:10"');
  });

  it("suggests a valid timecode for a quoted whole number over a minute", () => {
    expect(() => parseProject(projectYaml({ duration: '"90"' }))).toThrow(
      '"1:30"'
    );
  });
});

describe("overlay and section times", () => {
  it.each(["0", "90"])(
    "rejects an overlay from frame 90 whose out is %s",
    (end) => {
      expect(() => parseProject(projectYaml({ start: "90", end }))).toThrow(
        'Overlay intro: "out" time must be after "in" time'
      );
    }
  );

  it.each([
    ["before its in", ["    in: 60", "    out: 30"]],
    ["equal to its in", ["    in: 60", "    out: 60"]],
    ["inherited and before its in", ["    in: 100"]],
  ])("rejects a section whose out is %s", (_case, times) => {
    const yaml = projectYaml({
      overlayLines: ["sections:", "  - text: One", ...times],
    });
    expect(() => parseProject(yaml)).toThrow(
      'Overlay intro, section 1: "out" time must be after "in" time'
    );
  });

  it.each([
    ["at", 90],
    ["after", 100],
  ])("rejects a section that starts %s its overlay's end", (_case, start) => {
    const yaml = projectYaml({
      overlayLines: ["sections:", "  - text: One", `    in: ${start}`, "    out: 120"],
    });
    let error: unknown;
    try {
      parseProject(yaml);
    } catch (thrown) {
      error = thrown;
    }
    expect(error).toBeInstanceOf(ParseError);
    // The editor marks the line at the path
    expect(error).toMatchObject({
      issues: [
        {
          message:
            'Overlay intro, section 1: "in" time must be before the "out" time of its overlay, or the section is never drawn',
          path: ["overlays", 0, "sections", 0, "in"],
        },
      ],
    });
  });

  it("accepts a section that starts on its overlay's last frame", () => {
    const yaml = projectYaml({
      overlayLines: ["sections:", "  - text: One", "    in: 89"],
    });
    expect(parseProject(yaml).overlays[0].sections?.[0].inFrame).toBe(89);
  });

  it.each(["in", "out"])("reports a missing %s as missing", (key) => {
    const yaml = projectYaml().replace(new RegExp(`\\n    ${key}: .*`), "");
    expect(() => parseProject(yaml)).toThrow(
      `Overlay intro, ${key}: Required field is missing`
    );
  });
});

describe("transitions", () => {
  const SLIDE = "transition: { in: slide-left, out: slide-right, duration: 1 }";
  const FADE = { in: "fade", out: "fade" };
  const withType = (type: string, ...lines: string[]) => {
    const required = type === "parameter" ? ["label: L", "value: V"] : [];
    const overlayLines = [...required, ...lines];
    return projectYaml({ overlayLines }).replace("title", type);
  };
  const parseFirst = (yaml: string) => parseProject(yaml).overlays[0];

  it.each([
    ["title", FADE],
    ["callout", FADE],
    ["code", FADE],
    ["parameter", FADE],
    ["lower-third", { in: "slide-up", out: "slide-down" }],
  ])("of a %s come from its template without any others", (type, expected) => {
    expect(parseFirst(withType(type))).toMatchObject({
      transitionTypes: expected,
      transitionInFrames: 8,
    });
  });

  it("of a lower-third with sections fade", () => {
    const yaml = withType("lower-third", "sections:", "  - text: One");
    expect(parseFirst(yaml).transitionTypes).toEqual(FADE);
  });

  it("of the project come before the template's, and after its own", () => {
    const project = (...lines: string[]) =>
      `${withType("lower-third", ...lines)}\ndefaults:\n  ${SLIDE}`;
    expect(parseFirst(project())).toMatchObject({
      transitionTypes: { in: "slide-left", out: "slide-right" },
      transitionInFrames: 30,
    });
    expect(parseFirst(project("transition: { in: fade }"))).toMatchObject({
      transitionTypes: { in: "fade", out: "cut" },
      transitionInFrames: 8,
    });
  });

  it("of a section are its own, or else its overlay's", () => {
    const yaml = withType(
      "lower-third",
      SLIDE,
      "sections:",
      "  - text: One",
      "  - text: Two",
      "    transition: { in: typewriter }"
    );
    expect(parseFirst(yaml).sections).toMatchObject([
      { transitionTypes: { in: "slide-left" }, transitionInFrames: 30 },
      { transitionTypes: { in: "typewriter" }, transitionInFrames: 8 },
    ]);
  });
});

describe("shipped projects", () => {
  it("SAMPLE_PROJECT and every complete project example in the README parse", () => {
    const examples = [...readModuleFile("README.md").matchAll(/```yaml\n([\s\S]*?)```/g)]
      .map((match) => match[1])
      .filter((yaml) => /^project:/m.test(yaml));
    expect(examples.length).toBeGreaterThan(0);
    for (const yaml of [SAMPLE_PROJECT, ...examples]) {
      expect(parseProject(yaml).overlays.length).toBeGreaterThan(0);
    }
  });

  it("the editor starts with SAMPLE_PROJECT", () => {
    expect(useEditorStore.getState().yamlContent).toBe(SAMPLE_PROJECT);
  });
});

describe("unquoted times in YAML", () => {
  it("reads minutes and seconds the same as when quoted", () => {
    const parsed = parseProject(projectYaml({ start: "0:50", end: "1:30.500" }));
    expect(parsed.overlays[0]).toMatchObject({ inFrame: 1500, outFrame: 2715 });
  });

  // YAML reads 45.0 as the number 45, which would otherwise mean frame 45.
  it("marks an example as one when it is not the author's value", () => {
    expect(() => parseProject(projectYaml({ end: "1e2" }))).toThrow(
      'such as "45.250"'
    );
  });

  it("reports an unquoted negative decimal as negative", () => {
    expect(() => parseProject(projectYaml({ start: "-2.0" }))).toThrow(
      "Overlay intro, in: Invalid timecode -2.0: a time cannot be negative"
    );
  });

  it.each(["45.250", "45.0", "5.", "1e2"])(
    "rejects the decimal %s and says to quote it",
    (value) => {
      const parse = () => parseProject(projectYaml({ end: value }));
      expect(parse).toThrow("Overlay intro, out: Invalid timecode");
      expect(parse).toThrow("use a quoted decimal");
    }
  );

  it("checks sections too", () => {
    const section = projectYaml({
      overlayLines: ["sections:", "  - text: One", "    in: 1.0"],
    });
    expect(() => parseProject(section)).toThrow(
      "Overlay intro, section 1, in: Invalid timecode 1.0"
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
