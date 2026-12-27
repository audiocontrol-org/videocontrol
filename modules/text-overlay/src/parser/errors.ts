import type { ZodError, ZodIssue } from "zod";
import { MISSING_FIELD_MESSAGE } from "@/parser/schema";
import { overlayName } from "@/utils/overlay-name";

/** Location of a value in a project file, such as ["overlays", 0, "in"]. */
export type YamlPath = ReadonlyArray<string | number>;

/** One problem in a project file. The message names the place too. */
export interface ParseIssue {
  message: string;
  path: YamlPath;
}

/** Look up the value at a path, or undefined if there is none. */
export function valueAt(source: unknown, path: YamlPath): unknown {
  let value = source;
  for (const key of path) {
    if (typeof value !== "object" || value === null) {
      return undefined;
    }
    value = Object.getOwnPropertyDescriptor(value, key)?.value;
  }
  return value;
}

/**
 * Describe a path for someone reading the YAML file: overlays by id, or by
 * position when they have none, e.g. "Overlay presenter, section 2, in".
 */
export function describePath(path: YamlPath, source: unknown): string {
  if (path.length === 0) {
    return "top level";
  }

  const [first, index, ...rest] = path;
  if (first !== "overlays" || typeof index !== "number") {
    return path.join(", ");
  }

  const id = valueAt(source, ["overlays", index, "id"]);
  const overlay = `Overlay ${overlayName(typeof id === "string" ? id : undefined, index)}`;
  const [child, childIndex, ...childRest] = rest;
  if (child === "sections" && typeof childIndex === "number") {
    return [overlay, `section ${childIndex + 1}`, ...childRest].join(", ");
  }
  return [overlay, ...rest].join(", ");
}

function describeIssue(issue: ZodIssue): string {
  switch (issue.code) {
    case "unrecognized_keys": {
      const keys = issue.keys.map((key) => `"${key}"`).join(", ");
      return `Unknown key${issue.keys.length > 1 ? "s" : ""} ${keys}`;
    }
    case "invalid_type":
      return issue.received === "undefined"
        ? MISSING_FIELD_MESSAGE
        : `Expected ${issue.expected}, got ${issue.received}`;
    case "invalid_literal":
      return `Expected "${issue.expected}", got "${issue.received}"`;
    case "invalid_enum_value":
      return `Invalid value. Expected one of: ${issue.options.join(", ")}`;
    default:
      return issue.message;
  }
}

/** List schema errors, naming the place and the problem in each message. */
export function describeZodError(
  error: ZodError,
  source: unknown
): ParseIssue[] {
  return error.issues.map((issue) => ({
    message: `${describePath(issue.path, source)}: ${describeIssue(issue)}`,
    // Zod gives the path of the object that has the unknown keys
    path:
      issue.code === "unrecognized_keys"
        ? [...issue.path, issue.keys[0]]
        : issue.path,
  }));
}
