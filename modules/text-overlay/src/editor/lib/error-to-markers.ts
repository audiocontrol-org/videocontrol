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
  /** Offset where js-yaml started reading, before any space or comment */
  start: number;
  /** Offset after its text, or undefined if a syntax error came first */
  end?: number;
  value?: unknown;
  /** For a mapping, its keys and values. A missing value has no node. */
  children: YamlNode[];
}

interface ReadResult {
  /** Every node in the order it starts, up to the first syntax error */
  nodes: YamlNode[];
  syntaxError?: string;
}

function readNodes(yamlContent: string): ReadResult {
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
          node.end = state.position;
          node.value = state.result;
        }
      },
    });
  } catch (err) {
    if (!(err instanceof yaml.YAMLException)) throw err;
    return { nodes, syntaxError: err.reason };
  }

  return { nodes };
}

/** Find where a node's text starts, after any space or comment. */
function textStart(node: YamlNode, yamlContent: string): number {
  const skipped = /^(?:\s|#.*)*/.exec(yamlContent.slice(node.start));
  return node.start + (skipped?.[0].length ?? 0);
}

function locate(node: YamlNode, yamlContent: string): Location {
  const linesBefore = yamlContent
    .slice(0, textStart(node, yamlContent))
    .split("\n");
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
 * Find the node of a list item. js-yaml makes none for an item with no text,
 * such as a bare "-", so items are matched by counting those that have a value.
 */
function findItem(list: YamlNode, index: number): YamlNode | undefined {
  const { value: items, children } = list;
  if (!Array.isArray(items)) return undefined;
  if (children.length === items.length) return children[index];

  const hasValue = (value: unknown) => value !== null;
  if (!hasValue(items[index])) return undefined;
  const position = items.slice(0, index).filter(hasValue).length;
  const item = children.filter(({ value }) => hasValue(value)).at(position);
  return item?.value === items[index] ? item : undefined;
}

/** Find the nodes of a key and its value. Either can be missing. */
function findEntry(
  mapping: YamlNode,
  name: string,
  yamlContent: string
): { key?: YamlNode; value?: YamlNode } {
  const { children } = mapping;
  let index = 0;
  while (index < children.length) {
    const key = children[index];
    const hasValue = /^(?:\s|#[^\n]*\n)*:/.test(yamlContent.slice(key.end));
    if (String(key.value) === name) {
      return { key, value: hasValue ? children.at(index + 1) : undefined };
    }
    index += hasValue ? 2 : 1;
  }
  return {};
}

/**
 * Find the key or list item at a path, such as ["overlays", 0, "in"]. If it is
 * missing, find the closest one that contains it.
 */
export function findLocationForPath(
  yamlContent: string,
  path: YamlPath
): Location | undefined {
  let current: YamlNode | undefined = readNodes(yamlContent).nodes.at(0);
  let found: YamlNode | undefined;
  for (const key of path) {
    if (!current) break;
    const container: YamlNode = unwrap(current);
    if (typeof key === "number") {
      current = findItem(container, key);
      found = current ?? found;
    } else {
      const entry = findEntry(container, key, yamlContent);
      current = entry.value;
      found = entry.key ?? found;
    }
  }

  return found && locate(found, yamlContent);
}

/** What YAML allows after a closing quote, up to the end of the line. */
const AFTER_CLOSING_QUOTE = /^[^\S\n]*(?:$|[\n,\]}:]|(?<=\s)#)/;

/**
 * Find the quote that a syntax error probably comes from. An unclosed string
 * runs on to the next quote, which was meant to open another string, so the
 * text of that string follows it. Without a next quote, it never ends.
 *
 * A quoted string over several lines that ends normally is probably intended,
 * so it is not blamed, but it makes the cause of the error uncertain. So does
 * a string cut short on a later line, by a backslash that js-yaml rejects.
 */
function findUnclosedQuote(
  yamlContent: string,
  errorLine = 0
): {
  location?: Location;
  isUncertain: boolean;
} {
  const { nodes, syntaxError = "" } = readNodes(yamlContent);

  const multiline = nodes.filter(
    (node) =>
      typeof node.value === "string" &&
      /^["'][^]*\n/.test(
        yamlContent.slice(textStart(node, yamlContent), node.end)
      )
  );
  const runsOn = multiline.find(
    ({ end }) => !AFTER_CLOSING_QUOTE.test(yamlContent.slice(end))
  );
  const last = nodes.at(-1);
  const isCutShort =
    last !== undefined &&
    last.end === undefined &&
    /^["']/.test(yamlContent.slice(textStart(last, yamlContent))) &&
    locate(last, yamlContent).line < errorLine;
  const neverEnds = /^unexpected end of .* quoted scalar$/.test(syntaxError)
    ? last
    : undefined;

  const node = runsOn ?? neverEnds;
  return {
    location: node && locate(node, yamlContent),
    isUncertain: !node && (multiline.length > 0 || isCutShort),
  };
}

/** Split a parse error into one error per problem, each with its location. */
export function locateErrors(
  error: ParseError,
  source: string
): EditorError[] {
  // js-yaml's offsets do not count a byte order mark
  const yamlContent = source.replace(/^\uFEFF/, "");
  if (error.issues.length > 0) {
    return error.issues.map(({ message, path }) => ({
      message,
      ...findLocationForPath(yamlContent, path),
    }));
  }

  const { message, line, column } = error;
  const { location, isUncertain } = findUnclosedQuote(yamlContent, line);
  if (location) {
    return [{ message: `This quote may not be closed. ${message}`, ...location }];
  }
  const hint = isUncertain
    ? "The cause may be an unclosed quote on an earlier line. "
    : "";
  return [{ message: hint + message, line, column }];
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
