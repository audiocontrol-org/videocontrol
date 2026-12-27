import * as yaml from "js-yaml";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { describeTemplates } from "@/cli/commands/templates";
import { OverlayComposition } from "@/composition/OverlayComposition";
import { parseProject } from "@/parser/parse";
import { CodePanel } from "@/templates/Code";
import { TEMPLATES } from "@/templates/template-info";

const video = vi.hoisted(() => ({ frame: 0 }));

// Outside Remotion there is no current frame, so the tests choose one
vi.mock("remotion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("remotion")>()),
  useCurrentFrame: () => video.frame,
  useVideoConfig: () => ({ fps: 30 }),
}));

const REQUIRED = { title: "Text", label: "Label", value: "Text" };
const TYPES = Object.keys(TEMPLATES);
const PLACED = TYPES.filter((type) => type !== "title");

/** Settings for one overlay, which lasts 90 frames and has no transition. */
function overlayOf(type: string, settings: object = {}) {
  const { title, label, value } = REQUIRED;
  return {
    type,
    ...(type === "parameter" ? { label, value } : { title }),
    in: 0,
    out: 90,
    transition: { in: "cut", out: "cut" },
    ...settings,
  };
}

/** The HTML of one overlay on a frame. Code is drawn without its colors. */
function draw(overlay: object, defaults: object = {}, frame = 45): string {
  video.frame = frame;
  const project = parseProject(
    yaml.dump({ project: { name: "Test" }, defaults, overlays: [overlay] })
  );
  const [parsed] = project.overlays;
  return renderToStaticMarkup(
    parsed.type === "code"
      ? createElement(CodePanel, {
          overlay: parsed,
          theme: project.theme,
          html: parsed.title ?? "",
        })
      : createElement(OverlayComposition, { project })
  );
}

/** The styles of the element that directly contains a text. */
function styleOf(html: string, text = "Text"): string {
  const match = new RegExp(`style="([^"]*)">${text}<`).exec(html);
  if (!match) throw new Error(`"${text}" is not drawn: ${html}`);
  return match[1];
}

/** The default of a setting, as `pnpm cli templates` prints it. */
function printedDefault(type: string, setting: string): unknown {
  const lines = describeTemplates().map((line) => line.trim());
  const line = lines
    .slice(lines.indexOf(`📦 ${type}`))
    .find((candidate) => candidate.startsWith(`• ${setting}: `));
  const printed = /\(default: (.*)\)$/.exec(line ?? "")?.[1];
  if (printed === undefined) throw new Error(`No default ${setting} of ${type}`);
  return yaml.load(printed);
}

describe("pnpm cli templates gives the default that a template uses", () => {
  const cases: { type: string; setting: string; other: unknown }[] = [
    ...TYPES.map((type) => ({ type, setting: "fontSize", other: 77 })),
    ...PLACED.map((type) => ({ type, setting: "position", other: [7, 7] })),
  ];

  it.each(cases)("$type, $setting", ({ type, setting, other }) => {
    const without = draw(overlayOf(type));
    const withSetting = (value: unknown) =>
      draw(overlayOf(type, { [setting]: value }));

    const printed = printedDefault(type, setting);
    expect(withSetting(printed)).toBe(without);
    expect(withSetting(other)).not.toBe(without);
  });
});

describe("styles", () => {
  it.each(TYPES)("of the project apply to a %s, below its own", (type) => {
    const defaults = { style: { wordSpacing: "1px", textIndent: "1px" } };
    const style = { textIndent: "2px" };
    const drawn = styleOf(draw(overlayOf(type, { style }), defaults));
    expect(drawn).toContain("word-spacing:1px");
    expect(drawn).toContain("text-indent:2px");
    expect(drawn).not.toContain("text-indent:1px");
  });

  it("of the project set the font of everything but code", () => {
    const defaults = { style: { fontFamily: "Georgia" } };
    for (const type of TYPES) {
      const drawn = styleOf(draw(overlayOf(type), defaults));
      expect(drawn.includes("Georgia"), type).toBe(type !== "code");
    }
    expect(styleOf(draw(overlayOf("code"), defaults))).toContain("monospace");
  });

  it("of a code overlay set its own font", () => {
    const style = { fontFamily: "Courier" };
    expect(styleOf(draw(overlayOf("code", { style })))).toContain("Courier");
  });

  it("of a section cannot change its opacity or transform", () => {
    const style = { opacity: 0.3, transform: "scale(2)", color: "red" };
    const sections = [{ text: "Line", style }];
    const drawn = styleOf(draw(overlayOf("lower-third", { sections })), "Line");
    expect(drawn).toContain("color:red");
    expect(drawn).toContain("opacity:1");
    expect(drawn).not.toContain("scale");
  });
});

describe("a named position", () => {
  it.each([
    ["center", "translate(-50%, -50%)"],
    ["top-center", "translateX(-50%)"],
    ["bottom-center", "translateX(-50%)"],
  ])("%s stays centered while the overlay slides", (position, centering) => {
    const slide = { in: "slide-left", out: "cut", duration: 1 };
    const settings = { position, transition: slide };
    const at = (frame: number) =>
      draw(overlayOf("parameter", settings), {}, frame);
    expect(at(45)).toContain(`transform:${centering};`.slice(0, -1));
    expect(at(0)).toContain(`transform:${centering} translate(100px, `);
  });
});

it("gives each callout its own arrowhead", () => {
  const callout = overlayOf("callout", { arrow: true, arrow_target: [1, 2] });
  const project = parseProject(
    yaml.dump({ project: { name: "Test" }, overlays: [callout, callout] })
  );
  const html = renderToStaticMarkup(
    createElement(OverlayComposition, { project })
  );
  const ids = [...html.matchAll(/<marker id="([^"]+)"/g)].map(([, id]) => id);
  const used = [...html.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id);
  expect(new Set(ids).size).toBe(2);
  expect(used).toEqual(ids);
});
