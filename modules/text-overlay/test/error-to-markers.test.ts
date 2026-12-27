import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { findLocationForPath, locateErrors } from "@/editor/lib/error-to-markers";
import { useEditorStore } from "@/editor/stores/editorStore";
import type { YamlPath } from "@/parser/errors";
import { ParseError, parseProject } from "@/parser/parse";

/** Lines count from 0 here, so each line's index is the number expected. */
const PROJECT = [
  "project:", //                                          0
  "  name: Test", //                                      1
  "  duration: 10", //                                    2
  "overlays:", //                                         3
  "  - id: first", //                                     4
  "    type: title", //                                   5
  "    title: |", //                                      6
  "      in: not a key", //                               7
  "    in: 0", //                                         8
  "    out: 90", //                                       9
  "  - { type: title, title: Flow, in: 0, out: 90 }", // 10
  "  - type: lower-third", //                            11
  "    in: 0", //                                        12
  "    out: 90", //                                      13
  "    sections:", //                                    14
  "      - text: One", //                                15
  "      - text: Two", //                                16
  "        out: 60", //                                  17
];

/** The error from parsing a project, or undefined if it is valid. */
function parseErrorOf(yaml: string): ParseError | undefined {
  try {
    parseProject(yaml);
  } catch (err) {
    if (err instanceof ParseError) return err;
    throw err;
  }
  return undefined;
}

/** The errors shown for a project that is not valid. */
function errorsIn(yaml: string) {
  const error = parseErrorOf(yaml);
  if (!error) throw new Error("The project is valid");
  return locateErrors(error, yaml);
}

/** The errors shown for the project with some of its lines replaced. */
function errorsFor(changes: Record<number, string>) {
  return errorsIn(
    PROJECT.map((line, index) => changes[index] ?? line).join("\n")
  );
}

describe("findLocationForPath", () => {
  it.each<[YamlPath, number, number]>([
    [["project", "duration"], 2, 2],
    [["overlays", 0], 4, 4],
    [["overlays", 0, "in"], 8, 4],
    [["overlays", 1, "out"], 10, 39],
    [["overlays", 2, "in"], 12, 4],
    [["overlays", 2, "sections", 1, "out"], 17, 8],
  ])("finds %j", (path, line, column) => {
    expect(findLocationForPath(PROJECT.join("\n"), path)).toEqual({
      line,
      column,
    });
  });

  it("finds the closest container of something missing", () => {
    const yaml = PROJECT.join("\n");
    expect(findLocationForPath(yaml, ["overlays", 2, "title"])?.line).toBe(11);
    expect(
      findLocationForPath(yaml, ["overlays", 2, "sections", 0, "in"])?.line
    ).toBe(15);
    expect(findLocationForPath(yaml, ["theme"])).toBeUndefined();
  });

  it("finds an item of a list inside a list", () => {
    expect(findLocationForPath("a:\n  - [x, y]\n  - z", ["a", 0, 1])).toEqual({
      line: 1,
      column: 8,
    });
    expect(findLocationForPath("a:\n  - [x, y]", ["a", 0])?.line).toBe(1);
  });
});

describe("locateErrors", () => {
  it("locates every schema error, naming the place in its message", () => {
    expect(
      errorsFor({ 1: "  title: Test", 9: "    out: 90\n    fontSize: big" })
    ).toEqual([
      { message: "project, name: Required field is missing", line: 0, column: 0 },
      { message: 'project: Unknown key "title"', line: 1, column: 2 },
      {
        message: "Overlay first, fontSize: Expected number, got string",
        line: 10,
        column: 4,
      },
    ]);
  });

  it.each([
    ["a duration", { 2: '  duration: "10"' }, 2],
    ["a time", { 8: "    in: 2.5" }, 8],
    ["an out before its in", { 12: "    in: 120" }, 13],
    ["an out after the end", { 9: "    out: 900" }, 9],
    ["a section's out after the end", { 17: "        out: 900" }, 17],
    ["an unknown language", { 5: "    type: code\n    syntax: nope" }, 6],
  ])("locates %s", (_case, changes, line) => {
    const errors = errorsFor(changes);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(line);
  });

  it("gives an error about the whole file no line", () => {
    const error = new ParseError("Broken", undefined, undefined, [
      { message: "top level: Broken", path: [] },
    ]);
    expect(locateErrors(error, "")).toEqual([{ message: "top level: Broken" }]);
  });

  it.each([
    ["the end of the file", { 1: '  name: "Test' }],
    ["a later double quote", { 1: '  name: "Test', 2: '  duration: "0:10"' }],
    ["a later single quote", { 1: "  name: 'Test", 2: "  duration: '0:10'" }],
  ])("finds an unclosed quote that runs to %s", (_case, changes) => {
    expect(errorsFor(changes)).toMatchObject([
      {
        line: 1,
        column: 8,
        message: expect.stringMatching(/may not be closed.*YAML syntax error/),
      },
    ]);
  });

  it("keeps the line of a syntax error that no quote caused", () => {
    expect(
      errorsFor({ 1: '  name: "Test"', 2: "   duration: 10" })[0].line
    ).toBe(2);
    expect(
      errorsFor({ 1: '  name: "two\n    lines"', 2: "   duration: 10" })[0]
    ).toMatchObject({
      line: 3,
      message: expect.not.stringContaining("may not be closed"),
    });
  });
});

it("locates errors in a file that starts with a byte order mark", () => {
  const yaml = `\uFEFF${PROJECT.join("\n")}\n    misspelled: 1`;
  expect(errorsIn(yaml)).toMatchObject([{ line: 18, column: 4 }]);
});

/** Each way to remove one closing quote that leaves a syntax error. */
function unclosedQuoteCases(name: string, project: string) {
  const lines = project.split("\n");
  return lines.flatMap((text, line) => {
    if (!/"[^"]*"$/.test(text)) return [];
    const yaml = lines
      .map((other, index) => (index === line ? text.slice(0, -1) : other))
      .join("\n");
    // Without a line, the text is still YAML and the error is not about syntax
    return parseErrorOf(yaml)?.line === undefined
      ? []
      : [{ name, line, text: text.trim(), yaml }];
  });
}

const UNCLOSED = [
  ...unclosedQuoteCases(
    "the default project",
    useEditorStore.getState().yamlContent
  ),
  ...unclosedQuoteCases(
    "docs/sample.yaml",
    fs.readFileSync(path.resolve(__dirname, "../docs/sample.yaml"), "utf-8")
  ),
];

describe(`an unclosed quote, in ${UNCLOSED.length} places`, () => {
  it.each(["the default project", "docs/sample.yaml"])("covers %s", (name) => {
    expect(UNCLOSED.filter((item) => item.name === name)).not.toEqual([]);
  });

  it.each(UNCLOSED)("is marked in $name at $text", ({ line, yaml }) => {
    const errors = errorsIn(yaml);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(line);
    expect(errors[0].message).toContain("may not be closed");
  });
});

it("says so when it cannot tell whether a quote is unclosed", () => {
  const yaml = [
    "overlays:",
    '  - title: "Hello',
    '    subtitle: ", World"',
    "    in: 0",
  ].join("\n");
  const error = parseErrorOf(yaml);
  expect(error?.line).toBeGreaterThan(1);
  expect(errorsIn(yaml)).toMatchObject([
    {
      line: error?.line,
      message: expect.stringContaining("may be an unclosed quote on an earlier"),
    },
  ]);
});

it.each([
  [
    "code in a later overlay",
    [
      "overlays:",
      "  - type: title",
      '    title: "Hello',
      "    in: 0",
      "    out: 90",
      "  - type: code",
      "    title: |",
      "      const re = /\\d+/;",
    ],
    7,
  ],
  ["a later path", ["project:", '  name: "Test', "  x: C:\\Users\\me"], 2],
])("hints at an unclosed quote that runs into a backslash in %s", (_case, lines, line) => {
  const hint = "may be an unclosed quote on an earlier line";
  expect(errorsIn(lines.join("\n"))).toMatchObject([
    { line, message: expect.stringContaining(hint) },
  ]);
});

it("gives no hint for a bad escape on the line where the string opens", () => {
  const [error] = errorsIn('project:\n  name: "C:\\Users"');
  expect(error.line).toBe(1);
  expect(error.message).toMatch(/^YAML syntax error/);
});

describe("closed quotes", () => {
  it.each([
    ["a Windows path", ['  name: "C:\\Users"'], 1],
    ["an unknown escape", ['  name: "a\\qb"'], 1],
    ["an escape on a string's second line", ['  name: "a', '    b\\qb"'], 2],
    ["an error after a two-line string", ['  name: "two', '    lines"', "  bad"], 4],
    [
      "an error after a two-line string with a comment",
      ['  name: "two', '    lines" # note', "  bad"],
      4,
    ],
    [
      "an error after a two-line string in a list",
      ['  name: ["two', '    lines", x]', "  bad"],
      4,
    ],
  ])("are not blamed for %s", (_case, lines, line) => {
    const [error] = errorsIn(
      ["project:", ...lines, "  duration: 10", "overlays: []"].join("\n")
    );
    expect(error.message).not.toContain("may not be closed");
    expect(error.line).toBe(line);
  });
});

describe("empty list items", () => {
  const GOOD = ["- type: title", "  in: 0", "  out: 90"];
  const BAD = [...GOOD, "  misspelled: 1"];
  const indent = (lines: string[], by: string) =>
    lines.map((line) => by + line);
  const overlays = (items: string[]) =>
    ["project:", "  name: Test", "overlays:", ...indent(items, "  ")].join("\n");
  const sections = (items: string[]) =>
    overlays([...GOOD, "  sections:", ...indent(items, "    ")]);

  describe.each(["-", "- null", "- ~"])("%s", (empty) => {
    it.each([
      ["first", [empty, ...GOOD, ...BAD]],
      ["in the middle", [...GOOD, empty, ...BAD]],
      ["last", [...GOOD, ...BAD, empty]],
      ["among others", [empty, ...GOOD, "- null", empty, ...BAD, "-"]],
    ])("does not move the errors of overlays when %s", (_where, items) => {
      const yaml = overlays(items);
      const error = errorsIn(yaml).find(({ message }) =>
        message.includes("misspelled")
      );
      expect(yaml.split("\n")[error?.line ?? 0]).toBe("    misspelled: 1");
    });

    it.each([
      ["first", [empty, "- text: One", "- text: Two", "  bad: 1"]],
      ["in the middle", ["- text: One", empty, "- text: Two", "  bad: 1"]],
      ["last", ["- text: One", "- text: Two", "  bad: 1", empty]],
    ])("does not move the errors of sections when %s", (_where, items) => {
      const yaml = sections(items);
      const error = errorsIn(yaml).find(({ message }) =>
        message.includes('"bad"')
      );
      expect(yaml.split("\n")[error?.line ?? 0]).toBe("        bad: 1");
    });
  });

  it("are marked on their list when they have no text of their own", () => {
    expect(errorsIn(overlays([...GOOD, "-"]))).toMatchObject([{ line: 2 }]);
    expect(errorsIn(overlays([...GOOD, "- null"]))).toMatchObject([{ line: 6 }]);
  });
});

describe("keys without a value", () => {
  it("do not move later keys in braces", () => {
    const yaml = "{ draft, title: 5, empty: , in: 3 }";
    const columnOf = (key: string) => findLocationForPath(yaml, [key])?.column;
    expect(columnOf("draft")).toBe(2);
    expect(columnOf("title")).toBe(9);
    expect(columnOf("empty")).toBe(19);
    expect(columnOf("in")).toBe(28);
  });

  it("are read quickly when a long comment follows", () => {
    const yaml = `{ draft ${"# ".repeat(20)}\n, title: 5 }`;
    const start = performance.now();
    expect(findLocationForPath(yaml, ["title"])?.line).toBe(1);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("can have a comment before the colon", () => {
    const yaml = "? draft # note\r\n: 5\r\nin: 3";
    expect(findLocationForPath(yaml, ["in"])?.line).toBe(2);
  });

  it("do not move later keys written with a question mark", () => {
    const yaml = "? draft\n? title\n: 5\nin: 3";
    expect(findLocationForPath(yaml, ["title"])?.line).toBe(1);
    expect(findLocationForPath(yaml, ["in"])?.line).toBe(3);
  });
});
