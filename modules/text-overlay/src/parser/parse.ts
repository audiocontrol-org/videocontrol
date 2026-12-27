import * as yaml from "js-yaml";
import {
  describePath,
  describeZodError,
  valueAt,
  type ParseIssue,
  type YamlPath,
} from "@/parser/errors";
import {
  ProjectSchema,
  type Project,
  type TitleOverlay,
  type LowerThirdOverlay,
  type CalloutOverlay,
  type CodeOverlay,
  type ParameterOverlay,
  type TransitionType,
  type Section,
  type Timecode,
} from "@/parser/schema";
import {
  parseTimecode,
  parseDuration,
  calculateDurationFromOverlays,
  unquotedDecimalMessage,
} from "@/utils/timing";

/**
 * Parsed section with frame-based timing
 */
export interface ParsedSection {
  text: string;
  inFrame: number;
  outFrame: number;
  durationInFrames: number;
  transitionInFrames: number;
  transition?: ParsedTransition;
  style?: Record<string, string | number>;
}

/**
 * Base parsed overlay fields
 */
interface ParsedOverlayBase {
  inFrame: number;
  outFrame: number;
  durationInFrames: number;
  transitionInFrames: number;
  sections?: ParsedSection[];
}

/**
 * Parsed title overlay
 */
export type ParsedTitleOverlay = Omit<TitleOverlay, "in" | "out" | "sections"> & ParsedOverlayBase;

/**
 * Parsed lower-third overlay
 */
export type ParsedLowerThirdOverlay = Omit<LowerThirdOverlay, "in" | "out" | "sections"> & ParsedOverlayBase;

/**
 * Parsed callout overlay
 */
export type ParsedCalloutOverlay = Omit<CalloutOverlay, "in" | "out" | "sections"> & ParsedOverlayBase;

/**
 * Parsed code overlay
 */
export type ParsedCodeOverlay = Omit<CodeOverlay, "in" | "out" | "sections"> & ParsedOverlayBase;

/**
 * Parsed parameter overlay
 */
export type ParsedParameterOverlay = Omit<ParameterOverlay, "in" | "out" | "sections"> & ParsedOverlayBase;

/**
 * Union of all parsed overlay types
 */
export type ParsedOverlay =
  | ParsedTitleOverlay
  | ParsedLowerThirdOverlay
  | ParsedCalloutOverlay
  | ParsedCodeOverlay
  | ParsedParameterOverlay;

/**
 * Parsed transition with proper types
 */
export interface ParsedTransition {
  in: TransitionType;
  out: TransitionType;
  duration: number;
}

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
  defaults: {
    font: string;
    transition?: ParsedTransition;
    style?: Record<string, string | number>;
  };
  theme: {
    primary: string;
    secondary: string;
    text: string;
    accent: string;
  };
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
    const issues = describeZodError(result.error, parsed);
    const lines = issues.map(({ message }) => `  - ${message}`);
    throw new ParseError(
      `Validation errors:\n${lines.join("\n")}`,
      undefined,
      undefined,
      issues
    );
  }

  return result.data;
}

/**
 * Parse and process a project file into render-ready format
 */
export function parseProject(content: string): ParsedProject {
  const project = parseYaml(content);

  const fps = project.project.framerate;
  const [width, height] = project.project.resolution;

  const source = yaml.load(content, { schema: DECIMALS_AS_TEXT });
  const withPlace = (path: YamlPath, parse: () => number): number => {
    try {
      return parse();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw errorAt(path, `${describePath(path, source)}: ${message}`);
    }
  };
  const toFrames = (timecode: Timecode, path: YamlPath): number =>
    withPlace(path, () => {
      const written = valueAt(source, path);
      if (typeof timecode === "number" && typeof written === "string") {
        throw new Error(unquotedDecimalMessage(written));
      }
      return parseTimecode(timecode, fps);
    });
  const requireOutAfterIn = (
    inFrame: number,
    outFrame: number,
    path: YamlPath
  ): void => {
    if (outFrame <= inFrame) {
      throw errorAt(
        [...path, "out"],
        `${describePath(path, source)}: "out" time must be after "in" time`
      );
    }
  };

  const { duration } = project.project;
  const explicitDuration =
    duration !== undefined
      ? withPlace(["project", "duration"], () => parseDuration(duration, fps))
      : undefined;
  const requireWithinDuration = (outFrame: number, path: YamlPath): void => {
    if (explicitDuration !== undefined && outFrame > explicitDuration) {
      throw errorAt(
        [...path, "out"],
        `${describePath(path, source)} ends at frame ${outFrame}, after the project's duration of ${explicitDuration} frames`
      );
    }
  };

  // Apply defaults
  const defaultTransition = project.defaults?.transition
    ? {
        in: project.defaults.transition.in as TransitionType,
        out: project.defaults.transition.out as TransitionType,
        duration: project.defaults.transition.duration,
      }
    : undefined;

  const defaults = {
    font: project.defaults?.font ?? "Inter",
    transition: defaultTransition,
    style: project.defaults?.style,
  };

  const theme = {
    primary: project.theme?.primary ?? "#3B82F6",
    secondary: project.theme?.secondary ?? "#1E293B",
    text: project.theme?.text ?? "#F8FAFC",
    accent: project.theme?.accent ?? "#F59E0B",
  };

  // Process overlays with frame-based timing
  const overlays: ParsedOverlay[] = project.overlays.map((overlay, index) => {
    const overlayPath = ["overlays", index];
    const inFrame = toFrames(overlay.in, [...overlayPath, "in"]);
    const outFrame = toFrames(overlay.out, [...overlayPath, "out"]);
    const overlayDuration = outFrame - inFrame;

    // Get transition duration in frames
    const transitionDuration =
      overlay.transition?.duration ?? defaults.transition?.duration ?? 0.25;
    const transitionInFrames = Math.round(transitionDuration * fps);

    // Validate timing
    requireOutAfterIn(inFrame, outFrame, overlayPath);
    requireWithinDuration(outFrame, overlayPath);

    // Process sections with inheritance from parent
    const parsedSections: ParsedSection[] | undefined = overlay.sections?.map(
      (section: Section, sectionIndex) => {
        const sectionPath = [...overlayPath, "sections", sectionIndex];
        // Inherit in/out from parent if not specified
        const sectionInFrame = section.in !== undefined
          ? toFrames(section.in, [...sectionPath, "in"])
          : inFrame;
        const sectionOutFrame = section.out !== undefined
          ? toFrames(section.out, [...sectionPath, "out"])
          : outFrame;
        requireOutAfterIn(sectionInFrame, sectionOutFrame, sectionPath);
        if (sectionInFrame >= outFrame) {
          throw errorAt(
            [...sectionPath, "in"],
            `${describePath(sectionPath, source)}: "in" time must be before the "out" time of its overlay, or the section is never drawn`
          );
        }
        requireWithinDuration(sectionOutFrame, sectionPath);
        const sectionDuration = sectionOutFrame - sectionInFrame;

        // Inherit transition from parent if not specified
        const sectionTransition = section.transition ?? overlay.transition;
        const sectionTransitionDuration =
          sectionTransition?.duration ?? defaults.transition?.duration ?? 0.25;
        const sectionTransitionInFrames = Math.round(sectionTransitionDuration * fps);

        const parsedTransition: ParsedTransition | undefined = sectionTransition
          ? {
              in: sectionTransition.in as TransitionType,
              out: sectionTransition.out as TransitionType,
              duration: sectionTransition.duration,
            }
          : undefined;

        return {
          text: section.text,
          inFrame: sectionInFrame,
          outFrame: sectionOutFrame,
          durationInFrames: sectionDuration,
          transitionInFrames: sectionTransitionInFrames,
          transition: parsedTransition,
          style: section.style,
        };
      }
    );

    // Destructure to remove in/out and add frame-based timing
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { in: _in, out: _out, sections: _sections, ...rest } = overlay;

    return {
      ...rest,
      inFrame,
      outFrame,
      durationInFrames: overlayDuration,
      transitionInFrames,
      sections: parsedSections,
    } as ParsedOverlay;
  });

  // Calculate duration: use explicit duration if provided, otherwise derive from overlays
  let durationInFrames: number;
  if (explicitDuration !== undefined) {
    durationInFrames = explicitDuration;
  } else if (overlays.length > 0) {
    durationInFrames = calculateDurationFromOverlays(overlays);
  } else {
    throw errorAt(
      ["overlays"],
      "Project has no overlays and no explicit duration"
    );
  }

  return {
    project: {
      name: project.project.name,
      width,
      height,
      fps,
      durationInFrames,
    },
    defaults,
    theme,
    overlays,
  };
}

/**
 * Validate a YAML file without full parsing
 * Returns list of validation errors, or empty array if valid
 */
export function validateYaml(content: string): string[] {
  const errors: string[] = [];

  try {
    parseProject(content);
  } catch (err) {
    if (err instanceof ParseError) {
      errors.push(err.message);
    } else if (err instanceof Error) {
      errors.push(`Unexpected error: ${err.message}`);
    } else {
      errors.push(`Unknown error: ${String(err)}`);
    }
  }

  return errors;
}
