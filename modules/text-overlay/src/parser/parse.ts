import * as yaml from "js-yaml";
import {
  describePath,
  describeZodError,
  valueAt,
  type ParseIssue,
  type YamlPath,
} from "@/parser/errors";
import {
  DEFAULT_TRANSITION_SECONDS,
  MISSING_FIELD_MESSAGE,
  ProjectSchema,
  TRANSITION_KEY,
  type Overlay,
  type OverlayOf,
  type OverlayType,
  type Project,
  type Style,
  type Theme,
  type Timecode,
  type Transition,
} from "@/parser/schema";
import {
  templateTransition,
  type TransitionPair,
} from "@/templates/template-info";
import { errorReason } from "@/utils/error-reason";
import { findUnknownNames } from "@/utils/highlight";
import {
  parseDuration,
  parseTimecode,
  secondsToFrames,
  unquotedDecimalMessage,
} from "@/utils/timing";

/** The frames something is on screen: from inFrame, and before outFrame. */
interface FrameSpan {
  inFrame: number;
  outFrame: number;
}

/** A transition with its duration in frames. */
interface ParsedTransition {
  transitionTypes: TransitionPair;
  transitionInFrames: number;
}

/** A section with its settings worked out, as the templates use them. */
export interface ParsedSection extends FrameSpan, ParsedTransition {
  text: string;
  /** Its own styles only, to apply after those of its overlay */
  style?: Style;
}

/**
 * An overlay with its settings worked out: its times and its transition, also
 * when they come from a default, and the project's styles below its own.
 */
type Parsed<T extends Overlay> = Omit<
  T,
  "in" | "out" | "sections" | "style" | typeof TRANSITION_KEY
> &
  FrameSpan &
  ParsedTransition & { style: Style; sections?: ParsedSection[] };

export type ParsedOverlayOf<T extends OverlayType> = Parsed<OverlayOf<T>>;

/** An overlay of any type. */
export type ParsedOverlay = { [T in OverlayType]: ParsedOverlayOf<T> }[OverlayType];

/**
 * Result of parsing a project file
 */
export interface ParsedProject {
  project: {
    name: string;
    width: number;
    height: number;
    fps: number;
    durationInFrames: number;
  };
  theme: Theme;
  overlays: ParsedOverlay[];
}

/**
 * Parse error with location information: a line and column for a syntax error,
 * or a list of issues with their paths for invalid content
 */
export class ParseError extends Error {
  constructor(
    message: string,
    public readonly line?: number,
    public readonly column?: number,
    public readonly issues: ReadonlyArray<ParseIssue> = []
  ) {
    super(message);
    this.name = "ParseError";
  }
}

/** Create the error for a single problem at a path. */
function errorAt(path: YamlPath, message: string): ParseError {
  return new ParseError(message, undefined, undefined, [{ message, path }]);
}

/** Create the error for a list of problems in the content. */
function invalidContent(issues: ParseIssue[]): ParseError {
  const lines = issues.map(({ message }) => `  - ${message}`);
  return new ParseError(
    `Validation errors:\n${lines.join("\n")}`,
    undefined,
    undefined,
    issues
  );
}

/**
 * Reads unquoted decimals as the text the author wrote. YAML turns 45.0 into
 * the number 45, which as a time would silently mean frame 45, not 45 seconds.
 */
const DECIMALS_AS_TEXT = yaml.DEFAULT_SCHEMA.extend({
  implicit: [
    new yaml.Type("tag:yaml.org,2002:float", {
      kind: "scalar",
      resolve: (text: unknown) =>
        typeof text === "string" &&
        /^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i.test(text),
      construct: (text: unknown) => text,
    }),
  ],
});

/**
 * Parse YAML content into a validated Project
 */
export function parseYaml(content: string): Project {
  let parsed: unknown;

  try {
    parsed = yaml.load(content);
  } catch (err) {
    if (err instanceof yaml.YAMLException) {
      throw new ParseError(
        `YAML syntax error: ${err.message}`,
        err.mark?.line,
        err.mark?.column
      );
    }
    throw err;
  }

  const result = ProjectSchema.safeParse(parsed);

  if (!result.success) {
    throw invalidContent(describeZodError(result.error, parsed));
  }

  return result.data;
}

/**
 * The project's styles that apply to a type of overlay. Its font does not reach
 * code, which would lose its fixed letter width.
 */
function defaultStyleFor(type: OverlayType, style: Style = {}): Style {
  if (type !== "code") return style;
  const rest = { ...style };
  delete rest.fontFamily;
  return rest;
}

/**
 * Parse and process a project file into render-ready format
 */
export function parseProject(content: string): ParsedProject {
  const { project, defaults, theme, overlays: written } = parseYaml(content);

  const fps = project.framerate;
  const [width, height] = project.resolution;

  const source = yaml.load(content, { schema: DECIMALS_AS_TEXT });
  const withPlace = (path: YamlPath, parse: () => number): number => {
    try {
      return parse();
    } catch (err) {
      throw errorAt(path, `${describePath(path, source)}: ${errorReason(err)}`);
    }
  };
  const toFrames = (timecode: Timecode, path: YamlPath): number =>
    withPlace(path, () => {
      const text = valueAt(source, path);
      if (typeof timecode === "number" && typeof text === "string") {
        throw new Error(unquotedDecimalMessage(text));
      }
      return parseTimecode(timecode, fps);
    });

  const { duration } = project;
  const explicitDuration =
    duration !== undefined
      ? withPlace(["project", "duration"], () => parseDuration(duration, fps))
      : undefined;

  /** Read when an overlay, or a section of one, is on screen. */
  const toSpan = (
    times: { in?: Timecode; out?: Timecode },
    path: YamlPath,
    overlay?: FrameSpan
  ): FrameSpan => {
    const place = describePath(path, source);
    const inPath = [...path, "in"];
    const outPath = [...path, "out"];
    const read = (
      timecode: Timecode | undefined,
      timePath: YamlPath,
      inherited: number | undefined
    ): number => {
      if (timecode !== undefined) return toFrames(timecode, timePath);
      if (inherited !== undefined) return inherited;
      throw errorAt(
        timePath,
        `${describePath(timePath, source)}: ${MISSING_FIELD_MESSAGE}`
      );
    };
    const inFrame = read(times.in, inPath, overlay?.inFrame);
    const outFrame = read(times.out, outPath, overlay?.outFrame);

    if (outFrame <= inFrame) {
      throw errorAt(outPath, `${place}: "out" time must be after "in" time`);
    }
    if (overlay && inFrame >= overlay.outFrame) {
      throw errorAt(
        inPath,
        `${place}: "in" time must be before the "out" time of its overlay, or the section is never drawn`
      );
    }
    if (explicitDuration !== undefined && outFrame > explicitDuration) {
      throw errorAt(
        outPath,
        `${place} ends at frame ${outFrame}, after the project's duration of ${explicitDuration} frames`
      );
    }
    return { inFrame, outFrame };
  };

  const withFrames = (
    { in: entry, out: exit, duration: seconds }: Transition,
    path: YamlPath
  ): ParsedTransition => ({
    transitionTypes: { in: entry, out: exit },
    transitionInFrames: withPlace([...path, TRANSITION_KEY, "duration"], () =>
      secondsToFrames(
        seconds,
        fps,
        `Invalid transition duration ${seconds}`
      )
    ),
  });

  const overlays = written.map((overlay, index): ParsedOverlay => {
    const path = ["overlays", index];
    const {
      in: start,
      out: end,
      sections,
      style,
      [TRANSITION_KEY]: ownTransition,
      ...rest
    } = overlay;
    const span = toSpan({ in: start, out: end }, path);
    const transition = ownTransition ??
      defaults.transition ?? {
        ...templateTransition(overlay),
        duration: DEFAULT_TRANSITION_SECONDS,
      };

    return {
      ...rest,
      ...span,
      ...withFrames(transition, path),
      style: { ...defaultStyleFor(overlay.type, defaults.style), ...style },
      sections: sections?.map((section, sectionIndex) => {
        const sectionPath = [...path, "sections", sectionIndex];
        return {
          text: section.text,
          ...toSpan(section, sectionPath, span),
          ...withFrames(section.transition ?? transition, sectionPath),
          style: section.style,
        };
      }),
    };
  });

  const unknownNames = overlays.flatMap((overlay, index) =>
    overlay.type === "code"
      ? findUnknownNames(overlay.syntax, overlay.theme).map(
          ({ setting, problem }) => {
            const path = ["overlays", index, setting];
            return { message: `${describePath(path, source)}: ${problem}`, path };
          }
        )
      : []
  );
  if (unknownNames.length > 0) {
    throw invalidContent(unknownNames);
  }

  if (explicitDuration === undefined && overlays.length === 0) {
    throw errorAt(
      ["overlays"],
      "Project has no overlays and no explicit duration"
    );
  }

  return {
    project: {
      name: project.name,
      width,
      height,
      fps,
      durationInFrames:
        explicitDuration ??
        Math.max(...overlays.map(({ outFrame }) => outFrame)),
    },
    theme,
    overlays,
  };
}
