import * as yaml from "js-yaml";
import type * as Monaco from "monaco-editor";
import type { EditorError } from "@/editor/stores/editorStore";
import type { YamlPath } from "@/parser/errors";
import type { ParseError } from "@/parser/parse";

/** Position in the YAML text. Both numbers count from 0, as js-yaml's do. */
interface Location {
  line: number;
  column: number;
}

/** A value or key in the YAML text, as js-yaml read it. */
interface YamlNode {
  /** Offset where js-yaml started reading, before any space or line break */
  start: number;
  /** Line it ended on, or undefined if a syntax error came first */
  endLine?: number;
  value?: unknown;
  /** For a mapping, its keys and values in turn */
  children: YamlNode[];
}

/** List every node in the order it starts, up to the first syntax error. */
function readNodes(yamlContent: string): YamlNode[] {
  const nodes: YamlNode[] = [];
  const open: YamlNode[] = [];

  try {
    yaml.load(yamlContent, {
      listener: (event, state) => {
        if (event === "open") {
          const node: YamlNode = { start: state.position, children: [] };
          open.at(-1)?.children.push(node);
          open.push(node);
          nodes.push(node);
          return;
        }
        const node = open.pop();
        if (node) {
          node.endLine = state.line;
          node.value = state.result;
        }
      },
    });
  } catch (err) {
    // The parser has already reported it. The nodes read so far are the result
    if (!(err instanceof yaml.YAMLException)) throw err;
  }

  return nodes;
}

/** Find where a node's text starts, after any space or line break. */
function locate(node: YamlNode, yamlContent: string): Location {
  const space = /^\s*/.exec(yamlContent.slice(node.start))?.[0].length ?? 0;
  const linesBefore = yamlContent.slice(0, node.start + space).split("\n");
  return {
    line: linesBefore.length - 1,
    column: linesBefore[linesBefore.length - 1].length,
  };
}

/** js-yaml reads some collections as a node inside a node with the same value. */
function unwrap(node: YamlNode): YamlNode {
  const [child] = node.children;
  const isWrapper =
    node.children.length === 1 &&
    typeof node.value === "object" &&
    node.value !== null &&
    child.value === node.value;
  return isWrapper ? unwrap(child) : node;
}

/**
 * Find the key or list item at a path, such as ["overlays", 0, "in"]. If it is
 * missing, find the closest one that contains it.
 */
export function findLocationForPath(
  yamlContent: string,
  path: YamlPath
): Location | undefined {
  const [root] = readNodes(yamlContent);
  if (!root) return undefined;

  let current: YamlNode | undefined = root;
  let found: YamlNode | undefined;
  for (const key of path) {
    if (!current) break;
    const { value, children }: YamlNode = unwrap(current);
    if (Array.isArray(value)) {
      const item = typeof key === "number" ? children[key] : undefined;
      if (!item) break;
      found = item;
      current = item;
    } else {
      const index = children.findIndex(
        (child, i) => i % 2 === 0 && String(child.value) === String(key)
      );
      if (index === -1) break;
      found = children[index];
      // A key written as "? key" can have no value
      current = children.at(index + 1);
    }
  }

  return found && locate(found, yamlContent);
}

/**
 * Find the quote that a syntax error probably comes from. An unclosed string
 * runs on to a later quote, or to the end of the file, and js-yaml reports the
 * error there.
 */
function findUnclosedQuote(
  yamlContent: string,
  errorLine: number
): Location | undefined {
  const node = readNodes(yamlContent)
    .filter(({ start }) => /^\s*["']/.test(yamlContent.slice(start)))
    .at(-1);
  if (!node) return undefined;

  const location = locate(node, yamlContent);
  const runsIntoError =
    node.endLine === undefined ||
    (node.endLine === errorLine && location.line < errorLine);
  return runsIntoError ? location : undefined;
}

/** Split a parse error into one error per problem, each with its location. */
export function locateErrors(
  error: ParseError,
  yamlContent: string
): EditorError[] {
  if (error.issues.length > 0) {
    return error.issues.map(({ message, path }) => ({
      message,
      ...findLocationForPath(yamlContent, path),
    }));
  }

  const { message, line, column } = error;
  const quote =
    line === undefined ? undefined : findUnclosedQuote(yamlContent, line);
  return quote
    ? [{ message: `This quote may not be closed. ${message}`, ...quote }]
    : [{ message, line, column }];
}

/**
 * Convert EditorError to Monaco editor markers for inline error display
 */
export function errorsToMarkers(
  errors: EditorError[],
  model: Monaco.editor.ITextModel
): Monaco.editor.IMarkerData[] {
  return errors.map((error) => {
    // An error about the whole file has no line, and goes on the first one.
    // js-yaml's line can be one past the end of the text.
    const line = Math.min((error.line ?? 0) + 1, model.getLineCount());

    return {
      severity: 8, // MarkerSeverity.Error
      message: error.message,
      startLineNumber: line,
      startColumn: (error.column ?? 0) + 1,
      endLineNumber: line,
      endColumn: model.getLineContent(line).length + 1,
    };
  });
}
