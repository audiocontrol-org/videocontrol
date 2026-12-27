import { describe, expect, it } from "vitest";
import { findLocationForPath, locateErrors } from "@/editor/lib/error-to-markers";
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

/** The errors shown for the project with some of its lines replaced. */
function errorsFor(changes: Record<number, string>) {
  const yaml = PROJECT.map((line, index) => changes[index] ?? line).join("\n");
  try {
    parseProject(yaml);
  } catch (err) {
    if (err instanceof ParseError) return locateErrors(err, yaml);
    throw err;
  }
  throw new Error("The project is valid");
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
